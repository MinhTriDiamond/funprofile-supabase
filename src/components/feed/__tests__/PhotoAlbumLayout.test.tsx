// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MediaGrid } from '../MediaGrid';
vi.mock('@/i18n/LanguageContext',()=>({useLanguage:()=>({t:(key:string,values?:{index:number})=>key+(values ? ` ${values.index}`:'')})}));
vi.mock('@/components/ui/LazyImage',()=>({LazyImage:({src,alt,onLoad,style}:{src:string;alt:string;onLoad:React.ReactEventHandler<HTMLImageElement>;style:React.CSSProperties})=><img src={src} alt={alt} onLoad={onLoad} style={style}/>}));
vi.mock('../FeedVideoPlayer',()=>({FeedVideoPlayer:()=>null}));
vi.mock('../MediaGalleryViewer',()=>({MediaGalleryViewer:({media,isOpen,currentIndex,onNext}:{media:{url:string}[];isOpen:boolean;currentIndex:number;onNext:()=>void})=>isOpen?<div role="dialog"><span>{media[currentIndex].url}</span><button onClick={onNext}>Next original</button></div>:null}));
afterEach(()=>cleanup());
const images=(count:number)=>Array.from({length:count},(_,i)=>({url:`/original-${i}.png`,type:'image' as const}));
function load(index:number,width:number,height:number){const image=screen.getByAltText(`mdgOpenImage ${index+1}`);Object.defineProperties(image,{naturalWidth:{value:width,configurable:true},naturalHeight:{value:height,configurable:true}});fireEvent.load(image);}
it('uses a large left image and two stacked right images for a portrait lead',()=>{
 render(<MediaGrid media={images(3)}/>);load(0,800,1600);
 const grid=screen.getByTestId('photo-grid');
 expect(grid.dataset.photoLayout).toBe('three-portrait');
 expect((grid.children[0] as HTMLElement).style.gridArea).toBe('1 / 1 / 3 / 2');
 expect((grid.children[1] as HTMLElement).style.gridArea).toBe('1 / 2');
 expect((grid.children[2] as HTMLElement).style.gridArea).toBe('2 / 2');
});
it('switches a wide lead to a full top row without reordering the album',()=>{
 render(<MediaGrid media={images(3)}/>);load(0,1600,800);
 expect(screen.getByTestId('photo-grid').dataset.photoLayout).toBe('three-wide');
 fireEvent.click(screen.getByRole('button',{name:'mdgOpenImage 2'}));
 expect(screen.getByText('/original-1.png')).toBeTruthy();fireEvent.click(screen.getByText('Next original'));
 expect(screen.getByText('/original-2.png')).toBeTruthy();
});
it('stacks two wide images but keeps portrait pairs side by side',()=>{
 render(<MediaGrid media={images(2)}/>);load(0,1600,800);load(1,1600,800);
 expect(screen.getByTestId('photo-grid').dataset.photoLayout).toBe('two-wide');
 load(1,600,1200);expect(screen.getByTestId('photo-grid').dataset.photoLayout).toBe('two-columns');
});
it('bounds a single tall image and anchors long screenshots at the top',()=>{
 render(<MediaGrid media={images(1)}/>);load(0,500,3000);
 expect(screen.getByTestId('photo-grid').style.aspectRatio).toBe('0.8');
 expect(screen.getByAltText('mdgOpenImage 1').style.objectPosition).toBe('center top');
});
it('shows five tiles plus the exact hidden count and still browses every original',()=>{
 render(<MediaGrid media={images(8)}/>);
 expect(screen.getByTestId('photo-grid').children.length).toBe(5);expect(screen.getByText('+3')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'mdgOpenImage 5'}));
 expect(screen.getByText('/original-4.png')).toBeTruthy();
 for(let i=0;i<3;i++)fireEvent.click(screen.getByText('Next original'));
 expect(screen.getByText('/original-7.png')).toBeTruthy();
});
