
import React from 'react';
import { User, UserRole } from '../types';
import { LogOut, User as UserIcon, Activity } from 'lucide-react';

interface NavbarProps {
  user: User | null;
  onLogout: () => void;
}

const Navbar: React.FC<NavbarProps> = ({ user, onLogout }) => {
  return (
    <nav className="bg-emerald-700 text-white shadow-lg sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <div className="flex items-center space-x-2">
            <Activity className="h-8 w-8 text-emerald-300" />
            <span className="text-xl font-bold tracking-tight uppercase">REPORTIT</span>
          </div>
          
          <div className="flex items-center space-x-4">
            {user && (
              <div className="flex items-center space-x-4">
                <div className="hidden md:block text-right">
                  <p className="text-sm font-medium">{user.name}</p>
                  <p className="text-xs text-emerald-100 opacity-80">{user.role.replace('_', ' ')}</p>
                </div>
                <button
                  onClick={onLogout}
                  className="p-2 rounded-full hover:bg-emerald-600 transition-colors flex items-center space-x-1"
                >
                  <LogOut className="h-5 w-5" />
                  <span className="hidden sm:inline text-sm">Logout</span>
                </button>
              </div>
            )}
            {!user && (
              <div className="flex items-center space-x-2">
                <UserIcon className="h-5 w-5" />
                <span className="text-sm font-medium">Guest</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
