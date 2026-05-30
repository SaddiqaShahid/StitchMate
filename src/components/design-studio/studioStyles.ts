/** Custom scrollbar + studio layout utilities */
export const studioStyles = `
  .studio-scrollbar::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }
  .studio-scrollbar::-webkit-scrollbar-track {
    background: rgba(255, 255, 255, 0.06);
    border-radius: 999px;
  }
  .studio-scrollbar::-webkit-scrollbar-thumb {
    background: rgba(212, 160, 23, 0.45);
    border-radius: 999px;
  }
  .studio-scrollbar::-webkit-scrollbar-thumb:hover {
    background: rgba(212, 160, 23, 0.7);
  }
`;
