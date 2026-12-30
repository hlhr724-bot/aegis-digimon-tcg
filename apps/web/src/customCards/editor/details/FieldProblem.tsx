type Props = { id?: string; message: string | undefined };

export function FieldProblem({ id, message }: Props) {
  return message === undefined ? null : (
    <p id={id} className="aegis-field__message cc-field-problem" data-error="true" role="alert">
      {message}
    </p>
  );
}
