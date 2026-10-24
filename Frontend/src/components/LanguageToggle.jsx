import React from 'react';
import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';
import './LanguageToggle.css';

export const LanguageToggle = ({ className = '' }) => {
  const { i18n } = useTranslation();
  const isKhmer = (i18n.resolvedLanguage || i18n.language || 'en').startsWith('km');

  return (
    <button
      type="button"
      className={`lang-toggle-btn ${className}`.trim()}
      onClick={() => i18n.changeLanguage(isKhmer ? 'en' : 'km')}
      title={isKhmer ? 'Switch to English' : 'ប្ដូរទៅភាសាខ្មែរ'}
    >
      <Globe size={15} />
      <span className="lang-label">{isKhmer ? 'ខ្មែរ' : 'EN'}</span>
    </button>
  );
};

export default LanguageToggle;
