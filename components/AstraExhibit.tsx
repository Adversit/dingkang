import {useEffect, useEffectEvent, useLayoutEffect, useRef, useState} from 'react';
import {ImagePlus, Trash2, Undo2} from 'lucide-react';
import {openExhibit, releasePhoto, type Photo} from '@/lib/astra/exhibit';
import {presets, printLens, type Instrument, type Lens, type Source} from '@/lib/astra/instrument';
import AstraDialog from './AstraDialog';
import styles from './AstraStudio.module.css';

type Album = {
  photo?: Photo;
  previous?: {source: Source; lens: Lens; photo?: Photo};
};

export function useExhibits() {
  const [album, setAlbum] = useState<Album>({});
  const dispose = useEffectEvent(() => {
    releasePhoto(album.photo);
    releasePhoto(album.previous?.photo);
  });
  useEffect(() => () => dispose(), []);
  return {album, setAlbum};
}

type Props = {
  state: Instrument;
  album: Album;
  onChange(album: Album, source: Source, lens: Lens, message: string): void;
  onClose(): void;
};

function PhotoScore({photo}: {photo: Photo}) {
  const crop = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Reuse the center crop. The mirror samples it with drawImage whether
    // or not it is attached to this optional preview.
    const image = photo.texture.image;
    crop.current!.appendChild(image);
    return () => { image.remove(); };
  }, [photo]);

  return <figure className={styles.photoScore}>
    <div className={styles.crop} ref={crop} role="img" aria-label="本地展品的中心取景"/>
    <div className={styles.bars} role="img" aria-label={'原始八拍的音高 ' + photo.notes.map(n => n + 1).join('、')}>
      {photo.notes.map((note, index) => <i key={index}><b style={{height: (note + 1) * 12.5 + '%'}}/></i>)}
    </div>
    <figcaption>每列对应一拍，越亮的地方音越高。</figcaption>
  </figure>;
}

export default function AstraExhibit({state, album, onChange, onClose}: Props) {
  const {photo, previous} = album;
  const {source, lens, indigo} = state;
  const input = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    function visibility() {
      if (document.hidden && request.current) {
        request.current.abort();
        setLoading(false);
        setProblem('已取消读取，请重新选择。');
      }
    }
    document.addEventListener('visibilitychange', visibility);
    return () => {
      request.current?.abort();
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);

  async function choose(file: File) {
    request.current?.abort();
    const task = request.current = new AbortController();
    setLoading(true);
    setProblem('');
    try {
      const next = await openExhibit(file, task.signal);
      if (task.signal.aborted) return releasePhoto(next);
      releasePhoto(previous?.photo);
      onChange({photo: next, previous: {source, lens, photo}}, 'photo',
        {...lens, x: 55, y: 47, notes: next.notes}, '已用图片的明暗谱成八拍。');
    } catch (error) {
      if (task.signal.aborted) return;
      setLoading(false);
      setProblem(error instanceof Error && error.name === 'Error' ? error.message : '图片无法解码，请换一张图片。');
    } finally {
      if (request.current === task) request.current = null;
    }
  }

  function undo() {
    if (!previous) return;
    releasePhoto(photo);
    onChange({photo: previous.photo}, previous.source, previous.lens, '已还原上一件展品。');
  }

  function remove() {
    releasePhoto(photo);
    releasePhoto(previous?.photo);
    const clean = source === 'photo';
    onChange({}, clean ? indigo ? 'indigo' : 'film' : source,
      clean ? indigo ? printLens(indigo) : presets[0] : lens, '已清除本地展品和暂存图片。');
  }

  return <AstraDialog title="我的展品" closeLabel="关闭我的展品" onClose={onClose}>
    <div className={styles.importer}>
      {photo ? <PhotoScore photo={photo}/> :
        <p>选一张有权使用的图片。镜面取中心方形，按从左到右的明暗写成八拍，亮的地方音更高。</p>}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label="选择展品图片" hidden
        onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void choose(file);
        }}/>
      <button type="button" className={styles.upload} data-replace={Boolean(photo)} disabled={loading} onClick={() => input.current?.click()}>
        <ImagePlus size={26}/>{loading ? '正在读取…' : photo ? '替换图片' : '选择本地图片'}
      </button>
      {problem && <p role="alert">{problem}</p>}
      <p className={styles.limit}>静态 JPG、PNG 或 WebP，最大 12 MB 和 2000 万像素，宽高均为 128 至 8192 像素。</p>
      <p>图片留在当前页面，不上传。退出展厅后清除。链接只能带走旋律。你也可以存图、录短片，或授权把取景写入离线展品。</p>
      {photo && <div className={styles.controls}>
        {source !== 'photo' && <button type="button" className={styles.primary} disabled={loading}
          onClick={() => onChange(album, 'photo', {...lens, notes: photo.notes}, '已载入本地展品。')}>使用我的图片</button>}
        {previous && <button type="button" disabled={loading} onClick={undo}>
          <Undo2 size={16}/>{previous.photo ? '撤销替换' : '撤销导入'}
        </button>}
        <button type="button" disabled={loading} onClick={remove}><Trash2 size={16}/>移除图片</button>
      </div>}
    </div>
  </AstraDialog>;
}
