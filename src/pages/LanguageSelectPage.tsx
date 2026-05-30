import { Navigate } from 'react-router-dom';

/**
 * Legacy route: language is chosen in a modal on the landing page.
 * Sending users here still works — they are sent home with the modal open.
 */
const LanguageSelectPage = () => (
  <Navigate to="/" replace state={{ openLanguageModal: true }} />
);

export default LanguageSelectPage;
