import React from 'react';

export default function TaskTabs({ activeTab, onTabChange, tabs, counts }) {
  return (
    <div className="flex justify-center items-center border-b border-gray-300/30 px-6">
      <div className="flex gap-8">
        {tabs.map(tab => {
          const count = counts?.[tab.id] ?? 0;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              className={`px-8 py-4 text-base font-medium transition-all relative flex items-center gap-2 ${
                isActive ? 'text-gray-800 font-semibold' : 'text-gray-500 hover:text-gray-700'
              }`}
              onClick={() => onTabChange(tab.id)}
            >
              <span>{tab.label}</span>
              {count > 0 && (
                <span className={`text-xs px-2 py-0.5 rounded-full ${
                  isActive ? 'bg-gray-800 text-white' : 'bg-gray-200/80 text-gray-600'
                }`}>
                  {count}
                </span>
              )}
              {isActive && (
                <div
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-gray-600 rounded-t-full"
                  style={{ animation: 'slideIn 0.3s ease-out' }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
