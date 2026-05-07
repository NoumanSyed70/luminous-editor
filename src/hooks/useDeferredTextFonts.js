import { useEffect } from 'react';

let textFontsLoaded = false;

const TEXT_FONT_HREF =
  'https://fonts.googleapis.com/css2?family=Abril+Fatface&family=Amiri:wght@400;700&family=Anton&family=Aref+Ruqaa:wght@400;700&family=Baloo+Bhaijaan+2:wght@400;500;700&family=Bebas+Neue&family=Cabin:wght@400;600;700&family=DM+Sans:wght@400;500;700&family=Fira+Sans:wght@400;600;700&family=Gulzar&family=Lato:wght@400;700&family=Lobster&family=Merriweather:wght@400;700&family=Montserrat:wght@400;600;700;800&family=Noto+Naskh+Arabic:wght@400;600;700&family=Noto+Nastaliq+Urdu:wght@400;500;600;700&family=Nunito:wght@400;600;700&family=Oswald:wght@400;500;700&family=Playfair+Display:wght@400;600;700&family=Poppins:wght@400;500;700&family=PT+Serif:wght@400;700&family=Raleway:wght@400;600;700&family=Roboto+Slab:wght@400;600;700&family=Source+Sans+3:wght@400;600;700&family=Space+Grotesk:wght@400;500;700&display=swap';

export function useDeferredTextFonts(shouldLoad) {
  useEffect(() => {
    if (!shouldLoad || textFontsLoaded) return;

    const existing = document.head.querySelector(`link[data-text-fonts="true"]`);
    if (existing) {
      textFontsLoaded = true;
      return;
    }

    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `${TEXT_FONT_HREF}&display=swap`;
    link.setAttribute('data-text-fonts', 'true');
    document.head.appendChild(link);
    textFontsLoaded = true;
  }, [shouldLoad]);
}
