import type {Metadata} from 'next';
import ApertureStudio from '@/components/aperture/ApertureStudio';

const title='镜头展台 · 丁康的工作空间';
const description='转动迟日 50，拆开定焦镜头，看看九片叶片如何改变景深。换色、刻字，下载带互动二维码的展签。';
const cover='https://dingkang.vercel.app/assets/portfolio/aperture.webp';

export const metadata:Metadata={
  title,description,
  openGraph:{title,description,locale:'zh_CN',type:'website',images:[{url:cover,alt:'迟日 50 镜头展台'}]},
  twitter:{card:'summary_large_image',title,description,images:[cover]},
};

export default function Page() {
  return <ApertureStudio/>;
}
