import { layoutFor, type Layout } from '../layout';

/** Current layout, kept in sync with the window size and mirrored on <html data-layout> for CSS. */
class Viewport {
  layout = $state<Layout>(layoutFor(window.innerWidth, window.innerHeight));

  constructor() {
    const update = () => {
      this.layout = layoutFor(window.innerWidth, window.innerHeight);
      document.documentElement.dataset.layout = this.layout;
    };
    update();
    window.addEventListener('resize', update);
  }
}

export const viewport = new Viewport();
