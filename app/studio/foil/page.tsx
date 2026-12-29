import type { Metadata } from 'next';
import FoilStudio from '@/components/foil/FoilStudio';

const title = '流金请柬 · 丁康的工作空间';
const description = '给展览、读书会和演出制作一张随手指反光的邀请卡。下载能离线翻阅的互动请柬与高清图片。';
const cover = 'https://dingkang.vercel.app/assets/portfolio/foil.webp';

export const metadata: Metadata = {
  title, description,
  openGraph: { title, description, locale: 'zh_CN', type: 'website', images: [{url:cover, alt:'流金请柬'}] },
  twitter: { card: 'summary_large_image', title, description, images: [cover] },
};

export default function Page() {
  return <FoilStudio/>;
}
