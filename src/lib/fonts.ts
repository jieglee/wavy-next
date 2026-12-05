import { Bagel_Fat_One, Poppins, VT323 } from 'next/font/google'

/** Font pixel/retro (VT323, sama dengan judul halaman verify LOKÉT) untuk judul halaman Verifikasi Halaman Event */
export const vt323 = VT323({
  subsets: ['latin'],
  weight: '400',
  display: 'swap',
  variable: '--font-vt323',
})

export const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
  variable: '--font-poppins',
})

export const bagelFatOne = Bagel_Fat_One({
  subsets: ['latin'],
  weight: '400',
  display: 'swap',
  variable: '--font-bagel-fat-one',
})
