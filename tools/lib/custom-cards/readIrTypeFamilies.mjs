import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import typescript from "typescript-api";

const { SyntaxKind } = typescript;
const BASE_ACTION = "ActionBase";
const PRINTED_KEYWORD_OWNERS = new Set(["CardEffect", "CompiledCard"]);

function readDeclarations(directory) {
  const declarations = new Map();
  const files = readdirSync(directory, { recursive: true })
    .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
    .sort();
  for (const file of files) {
    const source = typescript.createSourceFile(
      file,
      readFileSync(join(directory, file), "utf8"),
      typescript.ScriptTarget.Latest,
      true,
    );
    for (const statement of source.statements) {
      if (typescript.isInterfaceDeclaration(statement) || typescript.isTypeAliasDeclaration(statement)) {
        declarations.set(statement.name.text, statement);
      }
    }
  }
  return declarations;
}

function getReferenceName(node) {
  if (typescript.isTypeReferenceNode(node)) {
    return node.typeName.getText();
  }
  return typescript.isImportTypeNode(node) ? node.qualifier?.getText() : undefined;
}

function getStringLiterals(node, declarations) {
  if (typescript.isParenthesizedTypeNode(node)) {
    return getStringLiterals(node.type, declarations);
  }
  if (typescript.isLiteralTypeNode(node)) {
    return typescript.isStringLiteral(node.literal) ? [node.literal.text] : [];
  }
  if (typescript.isUnionTypeNode(node)) {
    return node.types.flatMap((type) => getStringLiterals(type, declarations));
  }
  const declaration = declarations.get(getReferenceName(node));
  return declaration !== undefined && typescript.isTypeAliasDeclaration(declaration)
    ? getStringLiterals(declaration.type, declarations)
    : [];
}

export function readIrTypeFamilies(directory) {
  const declarations = readDeclarations(directory);
  const families = new Map();

  function readMembers(members, owner) {
    const properties = new Map();
    for (const member of members) {
      if (!typescript.isPropertySignature(member)) {
        continue;
      }
      properties.set(member.name.text, {
        owner,
        isBase: owner === BASE_ACTION,
        isRequired: member.questionToken === undefined,
        node: member.type,
      });
    }
    return properties;
  }

  function expandHeritage(node) {
    const name = node.expression.getText();
    if (name !== "Omit") {
      return expandObjects(name);
    }
    const [target, omitted] = node.typeArguments;
    const omittedKeys = getStringLiterals(omitted, declarations);
    return expandObjects(target.getText()).map(
      (properties) => new Map([...properties].filter(([key]) => !omittedKeys.includes(key))),
    );
  }

  function combine(groups) {
    return groups.reduce(
      (combined, group) => combined.flatMap((left) => group.map((right) => new Map([...left, ...right]))),
      [new Map()],
    );
  }

  function expandObjects(nameOrNode, owner) {
    if (typeof nameOrNode === "string") {
      const declaration = declarations.get(nameOrNode);
      if (declaration === undefined) {
        return [];
      }
      if (typescript.isTypeAliasDeclaration(declaration)) {
        return expandObjects(declaration.type, nameOrNode);
      }
      const inherited = (declaration.heritageClauses ?? []).flatMap((clause) => clause.types.map(expandHeritage));
      return combine([...inherited, [readMembers(declaration.members, nameOrNode)]]);
    }
    if (typescript.isParenthesizedTypeNode(nameOrNode)) {
      return expandObjects(nameOrNode.type, owner);
    }
    if (typescript.isTypeLiteralNode(nameOrNode)) {
      return [readMembers(nameOrNode.members, owner)];
    }
    if (typescript.isUnionTypeNode(nameOrNode)) {
      return nameOrNode.types.flatMap((type) => expandObjects(type, owner));
    }
    if (typescript.isIntersectionTypeNode(nameOrNode)) {
      return combine(nameOrNode.types.map((type) => expandObjects(type, owner)));
    }
    const name = getReferenceName(nameOrNode);
    return name === undefined ? [] : expandObjects(name);
  }

  function registerFamily(name, objects) {
    if (families.has(name)) {
      return name;
    }
    const family = { isDiscriminated: false, properties: new Map(), variants: new Map() };
    families.set(name, family);
    for (const object of objects) {
      const kindNode = object.get("kind")?.node;
      const kinds = kindNode === undefined ? [] : getStringLiterals(kindNode, declarations);
      family.isDiscriminated ||= kinds.length > 0;
      const targets = [family.properties];
      for (const kind of kinds) {
        if (!family.variants.has(kind)) {
          family.variants.set(kind, new Map());
        }
        targets.push(family.variants.get(kind));
      }
      for (const properties of targets) {
        for (const [key, property] of object) {
          if (property.node.kind !== SyntaxKind.NeverKeyword && !properties.has(key)) {
            properties.set(key, property);
          }
        }
      }
    }
    return name;
  }

  function resolveIndexedAccess(node) {
    const [key] = getStringLiterals(node.indexType, declarations);
    for (const object of expandObjects(node.objectType)) {
      const property = object.get(key);
      if (property !== undefined) {
        return resolveType(property.node, property.owner, key);
      }
    }
    return { isLiteral: true };
  }

  function resolveIntersection(node, owner, key) {
    const reference = node.types.map(getReferenceName).find((name) => name !== undefined);
    const baseKeys = new Set(expandObjects(reference).flatMap((object) => [...object.keys()]));
    const extraKeys = node.types
      .filter((type) => typescript.isTypeLiteralNode(type))
      .flatMap((type) => type.members.map((member) => member.name.text))
      .filter((extra) => !baseKeys.has(extra));
    if (extraKeys.length === 0) {
      return { family: registerFamily(reference, expandObjects(reference)) };
    }
    const name = registerFamily(`${reference}+${extraKeys.sort().join("+")}`, expandObjects(node, `${owner}.${key}`));
    registerFamily(reference, expandObjects(reference));
    families.get(name).inherits = reference;
    return { family: name };
  }

  function resolveType(node, owner, key) {
    if (typescript.isParenthesizedTypeNode(node) || typescript.isTypeOperatorNode(node)) {
      return resolveType(node.type, owner, key);
    }
    if (typescript.isArrayTypeNode(node)) {
      return { item: resolveType(node.elementType, owner, key) };
    }
    if (node.kind === SyntaxKind.StringKeyword) {
      return { isText: true };
    }
    if (typescript.isLiteralTypeNode(node)) {
      if (node.literal.kind === SyntaxKind.TrueKeyword || node.literal.kind === SyntaxKind.FalseKeyword) {
        return { literalBoolean: node.literal.kind === SyntaxKind.TrueKeyword };
      }
      return { isLiteral: true };
    }
    if (typescript.isIndexedAccessTypeNode(node)) {
      return resolveIndexedAccess(node);
    }
    if (typescript.isIntersectionTypeNode(node)) {
      return resolveIntersection(node, owner, key);
    }
    if (typescript.isTypeLiteralNode(node)) {
      const name = `${owner}.${key}`;
      return { family: registerFamily(name, expandObjects(node, name)) };
    }
    if (typescript.isUnionTypeNode(node)) {
      const literals = node.types.filter((type) => typescript.isTypeLiteralNode(type));
      const others = node.types.filter((type) => !typescript.isTypeLiteralNode(type));
      const merged = Object.assign({}, ...others.map((type) => resolveType(type, owner, key)));
      if (literals.length > 0) {
        const name = `${owner}.${key}`;
        merged.family = registerFamily(
          name,
          literals.flatMap((type) => expandObjects(type, name)),
        );
      }
      return merged;
    }
    const name = getReferenceName(node);
    if (name === "Array") {
      return { item: resolveType(node.typeArguments[0], owner, key) };
    }
    const objects = name === undefined ? [] : expandObjects(name);
    if (objects.length > 0) {
      const isGranted = name === "KeywordRef" && !PRINTED_KEYWORD_OWNERS.has(owner);
      return { family: registerFamily(isGranted ? "GrantedKeywordRef" : name, objects) };
    }
    return name === undefined ? {} : { isLiteral: true };
  }

  registerFamily("CompiledCard", expandObjects("CompiledCard"));

  return {
    describeFamily: (name) => families.get(name),
    describeProperty: ({ family, kind, key }) => {
      const entry = families.get(family);
      const property = entry?.variants.get(kind)?.get(key) ?? entry?.properties.get(key);
      if (property === undefined) {
        return undefined;
      }
      property.type ??= resolveType(property.node, property.owner, key);
      return { isBase: property.isBase, isRequired: property.isRequired, type: property.type };
    },
  };
}
