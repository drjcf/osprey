import React, { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { getCurrentUserRole } from '../../services/caseDevApi';

/**
 * EducatorGate — Route guard that only renders children for educator/admin users.
 * Redirects students to the home page.
 */
export default function EducatorGate({ children }) {
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCurrentUserRole()
      .then(setRole)
      .catch(() => setRole('student'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-900">
        <div className="w-8 h-8 border-4 border-osprey-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!['educator', 'admin', 'superadmin'].includes(role)) {
    return <Navigate to="/" replace />;
  }

  return children;
}
