import type {Metadata} from 'next';
import './globals.css';
import './kinetic.css';
import './hub-launchpad.css';
import './feedback/feedback.css';
import FeedbackEntry from '@/components/FeedbackEntry';
import HubFrameReady from '@/components/HubFrameReady';

const title='丁康的作品 · 交互设计、AI 与三维世界';
const description='用照片演奏一段音乐，逛行唐的村集，核对论文摘录，动手找出智能体漏掉的一步。';
const cover='https://dingkang.vercel.app/assets/portfolio/share.png';

export const metadata:Metadata={
  title:'丁康的工作空间',
  icons:{icon:'/favicon.svg'},
  description,
  openGraph:{
    title,description,type:'website',locale:'zh_CN',siteName:'丁康的工作空间',
    images:[{url:cover,width:1200,height:630,alt:'丁康的作品 · 万花琴实景'}],
  },
  twitter:{card:'summary_large_image',title,description,images:[cover]},
};
export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="zh-CN"><head><link rel="stylesheet" href="/apps/hub-workbench-unified.css"/></head><body><FeedbackEntry>{children}</FeedbackEntry><HubFrameReady/></body></html>;
}
