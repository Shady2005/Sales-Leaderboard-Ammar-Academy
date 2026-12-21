interface CountBarProps {
  count: number;
  leaderCount: number;
}

export function CountBar({ count, leaderCount }: CountBarProps) {
  const ratio = leaderCount > 0 ? Math.max(0, Math.min(1, count / leaderCount)) : 0;

  return (
    <div className="aa-bar" aria-hidden="true">
      <div className="aa-bar__track">
        <div
          className="aa-bar__fill"
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
    </div>
  );
}
