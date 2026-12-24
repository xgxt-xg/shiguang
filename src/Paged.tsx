import { useState, type ReactNode } from "react";
const batch = 36;
// Use the query as a React key so a new filter starts at the first batch.
export function Paged<T>({
  items,
  children,
}: {
  items: T[];
  children: (item: T) => ReactNode;
}) {
  const [limit, setLimit] = useState(batch);
  return (
    <>
      {items.slice(0, limit).map(children)}
      {limit < items.length && (
        <button
          className="soft more-dishes"
          onClick={() => setLimit((n) => n + batch)}
        >
          加载更多（剩余 {items.length - limit} 道）
        </button>
      )}
    </>
  );
}
