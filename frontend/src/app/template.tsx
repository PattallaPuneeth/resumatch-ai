/** Re-mounts on every navigation, so each page fades in gently (CSS only: no motion-dependent markup). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter flex flex-1 flex-col">{children}</div>;
}
