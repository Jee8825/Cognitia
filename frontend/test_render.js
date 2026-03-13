/* global global */
import { render } from '@testing-library/react';
import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import NoteStudio from './src/pages/NoteStudio.jsx';

// Polyfills
global.window = window;
global.document = document;
global.sessionStorage = { getItem: () => null, setItem: () => {} };

try {
  const { container } = render(
    <BrowserRouter>
      <NoteStudio />
    </BrowserRouter>
  );
  console.log("RENDER SUCCESS. HTML length:", container.innerHTML.length);
  if (container.innerHTML.includes('NoteStudio Crashed')) {
     console.log("CRASH DETECTED:");
     console.log(container.textContent);
  }
} catch (e) {
  console.log("REACT THREW:", e.message);
}
