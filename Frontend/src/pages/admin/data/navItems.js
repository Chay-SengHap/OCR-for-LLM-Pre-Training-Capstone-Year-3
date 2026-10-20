import { LayoutDashboard, Users, Layers, BarChart3, Terminal, Settings } from 'lucide-react';

export const navItems = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'annotators', label: 'Annotators', icon: Users, countKey: 'annotators' },
  { id: 'assignments', label: 'Image Ranges', icon: Layers, countKey: 'assignments' },
  { id: 'statistics', label: 'Statistics', icon: BarChart3 },
  { id: 'logs', label: 'Logs', icon: Terminal },
  { id: 'settings', label: 'Settings', icon: Settings },
];
