import { useState } from 'react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

export default function Layout({ title, children }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="app-shell">
      <Sidebar open={open} />
      <div className="main-area">
        <Topbar title={title} onToggleSidebar={() => setOpen((o) => !o)} />
        <div className="page-content">{children}</div>
      </div>
    </div>
  );
}
