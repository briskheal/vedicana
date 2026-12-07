import '../globals.css';

export const metadata = {
  title: 'Team Workspace — Meetings & Task Flow',
  description: 'Standalone Meeting Updates, Google Meet Scheduling, and Task Assignment Portal.',
};

export default function WorkspaceLayout({ children }) {
  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-300" style={{ colorScheme: 'dark' }}>
      {children}
    </div>
  );
}
