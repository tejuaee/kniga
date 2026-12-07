/** "Critic" next to a verified critic's name (an admin approved their request). Nothing for anyone else. */
export function CriticBadge({ user }) {
  if (user?.role !== 'critic') return null;
  return (
    <span className="badge badge--critic" title="Verified critic">
      Critic
    </span>
  );
}
