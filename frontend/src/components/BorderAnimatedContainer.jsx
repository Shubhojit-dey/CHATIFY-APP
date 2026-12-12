import React from 'react';

function BorderAnimatedContainer({ children, className = '' }) {
  return (
    <div className={`rounded-2xl animated-border shadow-2xl overflow-hidden z-10 ${className}`}>
      {children}
    </div>
  );
}

export default BorderAnimatedContainer;