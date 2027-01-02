import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Closet', short_name: 'Closet', lang: 'pt-BR', start_url: '/', display: 'standalone', background_color: '#2a1a12', theme_color: '#e9e5df',
    icons: [192, 512].map((n) => ({ src: `/icone-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })),
  };
}
