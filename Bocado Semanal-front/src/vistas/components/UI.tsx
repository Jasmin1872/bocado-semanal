export function EmptyNotice({ title, text }: any) {
  return (
    <div className="panel">
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  );
}
