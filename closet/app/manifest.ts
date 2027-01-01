import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Closet', short_name: 'Closet', lang: 'pt-BR', start_url: '/', display: 'standalone', background_color: '#f5e6e4', theme_color: '#4b1524',
    icons: [192, 512].map((n) => ({ src: `/icone-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })),
  };
}
