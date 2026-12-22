import { hydrate, mount } from 'svelte';
import App from './App.svelte';
import './app.css';

const target = document.getElementById('app');
if (!target) throw new Error('#app not found');

// A future prerender step will mark #app with data-prerendered so the markup is hydrated, not replaced.
const app = target.hasAttribute('data-prerendered') ? hydrate(App, { target }) : mount(App, { target });

export default app;
