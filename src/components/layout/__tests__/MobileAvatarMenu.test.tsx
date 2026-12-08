/** @vitest-environment jsdom */
import {afterEach, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {AppNavbar} from '../FacebookNavbar';
const state=vi.hoisted(()=>({mobile:true,admin:false,navigate:vi.fn(),language:vi.fn(),update:vi.fn(),signOut:vi.fn().mockResolvedValue(undefined)}));
vi.mock('react-router-dom',()=>({useNavigate:()=>state.navigate,useLocation:()=>({pathname:'/'})}));
vi.mock('@tanstack/react-query',()=>({useQuery:()=>({data:{username:'amos',display_name:'Amos'}})}));
vi.mock('@/hooks/useCurrentUser',()=>({useCurrentUser:()=>({userId:'user-1',isAuthenticated:true})}));
vi.mock('@/hooks/useAdminRole',()=>({useAdminRole:()=>({isAdmin:state.admin})}));
vi.mock('@/hooks/use-mobile',()=>({useIsMobileOrTablet:()=>state.mobile}));
vi.mock('@/i18n/LanguageContext',()=>({useLanguage:()=>({t:(key:string)=>key,language:'en',setLanguage:state.language})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{signOut:state.signOut}}}));
vi.mock('@/hooks/useVersionCheck',()=>({forceAppUpdate:state.update}));
vi.mock('../InlineSearch',()=>({InlineSearch:()=>null}));
vi.mock('../NotificationDropdown',()=>({NotificationDropdown:()=>null}));
vi.mock('../HeaderGridMenu',()=>({HeaderGridMenu:()=>null}));
vi.mock('../ValentineMusicButton',()=>({ValentineMusicButton:()=>null}));
vi.mock('@/components/donations/GiftNavButton',()=>({GiftNavButton:()=>null}));
vi.mock('@/components/feed/FacebookLeftSidebar',()=>({LeftSidebar:()=>null}));
vi.mock('@/components/angel-ai',()=>({AngelChatWidget:()=>null}));
vi.mock('@/modules/pet/components/PetNavHoverButton',()=>({PetNavHoverButton:()=>null}));
vi.mock('@/modules/live/components/StartLiveDialog',()=>({StartLiveDialog:()=>null}));
afterEach(()=>{cleanup();vi.clearAllMocks();state.mobile=true;state.admin=false;});
function open(){render(<AppNavbar/>);fireEvent.keyDown(screen.getByRole('button',{name:'navProfileMenu'}),{key:'Enter'});}
it.each([true,false])('opens account actions on mobile=%s without navigating',mobile=>{state.mobile=mobile;open();expect(state.navigate).not.toHaveBeenCalled();expect(screen.getByText('settings')).toBeTruthy();expect(screen.getByText('navUpdateApp')).toBeTruthy();expect(screen.getByText('signOut')).toBeTruthy();expect(screen.queryByText('navAdminDashboard')).toBeNull();});
it('keeps profile destination',()=>{open();fireEvent.click(screen.getByText('Amos'));expect(state.navigate).toHaveBeenCalledWith('/profile/user-1');});
it('runs update only when selected',()=>{open();expect(state.update).not.toHaveBeenCalled();fireEvent.click(screen.getByText('navUpdateApp'));expect(state.update).toHaveBeenCalledTimes(1);});
it('keeps admin actions role-gated',()=>{state.admin=true;open();expect(screen.getByText('navAdminDashboard')).toBeTruthy();});
it('expands languages inside account menu',()=>{open();fireEvent.click(screen.getByRole('button',{name:/language/}));expect(screen.getAllByRole('button',{pressed:false}).length).toBeGreaterThan(0);fireEvent.click(screen.getAllByRole('button',{pressed:false})[0]);expect(state.language).toHaveBeenCalledTimes(1);});
it('signs out only when selected',async()=>{open();expect(state.signOut).not.toHaveBeenCalled();fireEvent.click(screen.getByText('signOut'));await vi.waitFor(()=>expect(state.navigate).toHaveBeenCalledWith('/auth'));expect(state.signOut).toHaveBeenCalledTimes(1);});

it('opens via a pointer tap and keeps settings destination',()=>{vi.stubGlobal('PointerEvent',MouseEvent);render(<AppNavbar/>);fireEvent.pointerDown(screen.getByRole('button',{name:'navProfileMenu'}),{button:0,ctrlKey:false});fireEvent.click(screen.getByText('settings'));expect(state.navigate).toHaveBeenCalledWith('/settings');vi.unstubAllGlobals();});
