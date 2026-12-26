import type {Metadata} from 'next';
import Invitation from './Invitation';

const title='会面邀请 · 选个时间';
const description='查看对方提议的时间，选好后复制回复，也可下载日历。';

export const metadata:Metadata={
  title,description,referrer:'no-referrer',
  robots:{index:false,follow:false},
  openGraph:{title,description,type:'website',locale:'zh_CN'},
  twitter:{card:'summary',title,description},
};

export default function Meet() {
  return <Invitation/>;
}
