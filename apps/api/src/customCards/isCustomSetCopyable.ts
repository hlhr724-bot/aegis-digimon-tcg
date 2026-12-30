type Params = { allowsCopies: boolean; updatedAt: number; publishedAt: number };

export function isCustomSetCopyable({ allowsCopies, updatedAt, publishedAt }: Params): boolean {
  return allowsCopies && updatedAt <= publishedAt;
}
