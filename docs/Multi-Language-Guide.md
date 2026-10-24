# Multi-Language (i18n) Quick Reference

**Stack:** `i18next` + `react-i18next` + `i18next-browser-languagedetector`  
**Languages:** English (`en`), Khmer (`km`)

---

## 1. Key Files

- **Config**: [`Frontend/src/i18n.js`](../Frontend/src/i18n.js)
- **Translations**:
  - English: [`Frontend/src/locales/en.json`](../Frontend/src/locales/en.json)
  - Khmer: [`Frontend/src/locales/km.json`](../Frontend/src/locales/km.json)
- **Toggle Component**: [`Frontend/src/components/LanguageToggle.jsx`](../Frontend/src/components/LanguageToggle.jsx)
- **Fonts**: `Koh Santepheap` & `Kantumruy Pro` via [`Frontend/index.html`](../Frontend/index.html) and [`Frontend/src/index.css`](../Frontend/src/index.css)

---

## 2. Usage in Components

```jsx
import { useTranslation } from 'react-i18next';

export default function Example() {
  const { t } = useTranslation();

  return (
    <div>
      {/* Basic key */}
      <h1>{t('dashboard.overview')}</h1>

      {/* Dynamic variable: "Welcome back, Sophea!" */}
      <p>{t('login.errors.welcomeBack', { name: 'Sophea' })}</p>
    </div>
  );
}
```

---

## 3. Adding New Translations

Add matching keys to both JSON files:

```json
// en.json
{ "section": { "myButton": "Save" } }

// km.json
{ "section": { "myButton": "រក្សាទុក" } }
```

In JSX: `{t('section.myButton')}`

---

## 4. Toggle Button Placement

```jsx
import LanguageToggle from '../components/LanguageToggle';

<LanguageToggle />
```
*Current locations:* Login page header, Admin Dashboard topbar, Annotator footer.

---

## 5. Khmer Font Rule

To ensure elements display Khmer fonts properly when language is set to `km`:

```css
:root[data-lang="km"] .your-container {
  font-family: 'Kantumruy Pro', 'Koh Santepheap', sans-serif !important;
}
```
