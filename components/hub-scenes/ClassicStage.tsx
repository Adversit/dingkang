import {ArrowUpRight, CalendarDays, Clock3, Film, LampDesk, Puzzle} from 'lucide-react';
import {lanternGame, moduleById, modules, tideDemo} from '@/lib/hub/catalog';
import type {HubStageProps} from './types';
import '../../app/themes/classic.css';

const journal = moduleById('wandeng-evening');
const projectCount = modules.filter(item => item.space === 'portfolio' && !item.archived).length;

export default function ClassicStage({
  title, section, search, searchBox, disabled, recentModules, onLaunch, onSection,
}: HubStageProps) {
  const searching = !!search.trim();
  const home = section === 'all' && !searching;
  const showRecent = !searching && recentModules.length > 0 && (home || section === 'portfolio');
  const heading = searching && section !== 'favorites' ? '搜索结果' : home ? '工作台' : title;

  return <div className="hub-launchpad-head classic-stage">
    <div className="classic-heading">
      <h1>{heading}</h1>
      {searchBox}
    </div>
    {(home || showRecent) && <div className="classic-desk">
      {showRecent && <section className="classic-recent" aria-label="最近使用">
        <h2><Clock3 size={17} aria-hidden="true"/>最近使用</h2>
        <div>{recentModules.map(item =>
          <button type="button" key={item.id} disabled={disabled} onClick={() => onLaunch(item)}>
            <i style={{backgroundColor: item.color}} aria-hidden="true"/>
            {item.name}<ArrowUpRight size={16} aria-hidden="true"/>
          </button>
        )}</div>
      </section>}
      {home && <nav className="classic-shortcuts" aria-label="快捷打开">
        <h2>快捷打开</h2>
        <div>
          <button type="button" disabled={disabled} onClick={() => onSection('personal')}>
            <CalendarDays size={21} aria-hidden="true"/>工作日历
          </button>
          {journal && !journal.archived && !recentModules.some(item => item.id === journal.id) &&
            <button type="button" disabled={disabled} onClick={() => onLaunch(journal)}>
              <LampDesk size={21} aria-hidden="true"/>{journal.name}
            </button>}
          <button type="button" disabled={disabled} onClick={() => onSection(lanternGame.id)}>
            <Puzzle size={21} aria-hidden="true"/>{lanternGame.name}
          </button>
          <button type="button" disabled={disabled} onClick={() => onSection(tideDemo.id)}>
            <Film size={21} aria-hidden="true"/>{tideDemo.name}
          </button>
        </div>
      </nav>}
    </div>}
    {home && <h2 className="classic-index">{title}<span>{projectCount}</span></h2>}
  </div>;
}
