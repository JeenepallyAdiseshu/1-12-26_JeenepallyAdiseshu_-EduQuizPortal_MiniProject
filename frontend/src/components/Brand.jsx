import React from 'react';
import { Link } from 'react-router-dom';

export function Brand({ light = false, to = '/' }) {
  return (
    <Link to={to} className={`brand ${light ? 'light-brand' : ''}`}>
      <div className="brand-mark">
        E<span>Q</span>
      </div>
      <div className="brand-text">
        <b>
          eduquiz<span>.</span>
        </b>
        <small>SMART ASSESSMENT</small>
      </div>
    </Link>
  );
}
