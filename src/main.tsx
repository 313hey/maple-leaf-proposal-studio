import { BrandLogo } from './BrandLogo';
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Palette, BookOpen, CalendarDays, Check, ChevronDown, CloudOff, ChevronLeft, ChevronRight, CircleHelp, Copy, FileDown, FileText, Globe2, ImagePlus, LayoutTemplate, MapPin, MousePointerClick, MoreHorizontal, PanelLeftClose, Library, Plus, Search, Settings2, Sparkles, Type, Users, WandSparkles, ZoomIn, ZoomOut } from 'lucide-react';
import './style.css';
import './program.css';
import './responsive.css';
import './meal.css';
import './studio-fields.css';
import './itinerary.css';
import './clauses.css';
import './overrides.css';
import { buildItineraryPages, ItinerarySheet, resolvedLayout, type DayData, type DayLayout } from './itinerary';
import { ClauseEditor, StructuredPricingPage, type ClauseKind, type ClauseLanguage } from './clauses';
import { DateField } from './DateField';
import { SampleClassEditor, SampleClassPage } from './sample-class';
import type { ExportData } from './export';
import {deleteErrorMessage,hasPricingContent,projectLabel,syncErrorSummary} from './ui-text';
// Export libraries (docx, pdf-lib, html-to-image) load only when a file is exported.
const loadExport=()=>import('./export');
import { ExportDialog } from './ExportDialog';
import { ProjectListDialog } from './ProjectListDialog';
import { AttractionsLibrary } from './AttractionsLibrary';
import {applyAttractionSelection} from './attraction-selection';
import {ResourceDrawer} from './ResourceDrawer';
const DesignStudio=React.lazy(()=>import('./design/DesignStudio').then(module=>({default:module.DesignStudio})));
import {ATTRACTION_DRAG_TYPE,IMAGE_DRAG_TYPE,appendName,imageDropTarget,imageTargetLabel,textDropSlot,type ImageDropTarget} from './canvas-drop';
import {loadAttractionDetails} from './attractions-store';
import type {Attraction} from './attractions-types';
import { AttractionsSection, AttractionsPage } from './AttractionsSection';
import { snapshotAttraction } from './attractions-types';
import {useAttractionLayout} from './useAttractionLayout';
import {learningDisplay} from './attraction-layout';
import type { AttractionSnapshot } from './attractions-types';
import './attractions.css';
import type { Highlight } from './proposal-types';
import { blankProject, getActiveProjectId, hasPendingProject, loadLocalProjects, loadLocalProjectsForBackup, loadProjects, loadProjectList, loadProjectDetail, loadAllProjectsForBackup, projectListItem, retryPendingProjects, ProjectCloudSaveError, removeProject, saveProjects, saveProject, saveProjectLocally, setActiveProjectId, type ProjectData, type ProjectListItem } from './project-store';
import './export.css';
import './studio-ui.css';
import './workflow-ui.css';
import {CreateProjectDialog,SectionManager} from './ProjectStructure';
import {SECTION_DEFS,visibleSections,exportSections,exportChecks,sectionOrder,type DocumentSection,type ProgrammeType} from './document-sections';
import {applyItineraryImport,type ItineraryImport,type ImportMode} from './itinerary-operations';
import { ItineraryManager } from './ItineraryManager';
import { ProjectBackupPanel } from './ProjectBackupPanel';
import { programPages } from './itinerary-data';
import './brand.css';
import './workspace.css';
import {ContentLibrary} from './ContentLibrary';
import {ClassTemplateLibrary,SaveClassTemplateDialog} from './ClassTemplateLibrary';
import {CloudSyncPanel} from './CloudSyncPanel';
import {cloudEnabled,subscribeCloudTable} from './cloud-store';
import {readImage} from './image-utils';
import {hasClassContent,type SampleClassData} from './sample-class-data';
import './class-library.css';
import './asset-library.css';
import './attraction-pages.css';
import './cloud-sync.css';
import {inlineTextTarget,resolvePreviewEditLocation} from './preview-edit';
import {InlineTextEditor} from './InlineTextEditor';
const NO_ATTRACTIONS:AttractionSnapshot[]=[];

type Section = 'Overview' | 'Highlights' | 'Attractions' | 'Learning objectives' | 'Daily itinerary' | 'Sample class' | 'Pricing & details';
type Day = DayData;
const starterProject=():ProjectData=>({...blankProject(),name:'新研学方案'});
const hasProjectContent=(item:ProjectData)=>Boolean(item.title.trim()||item.subtitle.trim()||item.summary.trim()||item.destination.trim()||item.audience.trim()||item.coverImage||item.overviewImage||item.highlights.some(h=>h.title.trim()||h.text.trim()||h.image)||item.days.some(d=>d.title.trim()||d.morning.trim()||d.afternoon.trim()||d.evening.trim()||d.date||d.image)||item.sampleClass.rows.some(r=>r.cells.some(Boolean))||item.fee.trim()||item.groupSize.trim()||item.groupSizeZh.trim()||item.attractions?.length||Object.values(item.clauses).some(list=>list.some(c=>c.en.trim()||c.zh.trim()))||Boolean(item.design?.pages.length));
const WORKSPACE_MODE_KEY='maple-studio-workspace-mode-v2';
const chapterFor:Record<DocumentSection,Section>={cover:'Overview',overview:'Overview',highlights:'Highlights',attractions:'Attractions',program:'Daily itinerary',itinerary:'Daily itinerary',sample:'Sample class',pricing:'Pricing & details'};
function App() {
  const [createOpen,setCreateOpen]=useState(false);
  const [structureOpen,setStructureOpen]=useState(false);
  const [durationNotice,setDurationNotice]=useState('');
  const [itineraryMode,setItineraryMode]=useState<'table'|'detail'>('table');
  const [compactWorkspace,setCompactWorkspace]=useState(()=>window.innerWidth<900);
  const [workspaceMode,setWorkspaceMode]=useState<'canvas'|'edit'|'split'|'preview'|'design'>(()=>{const saved=localStorage.getItem(WORKSPACE_MODE_KEY);if(window.innerWidth<900)return saved==='preview'?saved:'edit';return saved==='edit'||saved==='preview'||saved==='split'||saved==='design'?saved:'canvas'});
  const [panelOpen,setPanelOpen]=useState(false);
  const [resourceOpen,setResourceOpenState]=useState(()=>localStorage.getItem('maple-studio-resources-open')!=='0');
  const setResourceOpen=(open:boolean)=>{setResourceOpenState(open);localStorage.setItem('maple-studio-resources-open',open?'1':'0')};
  const [resourceNotice,setResourceNotice]=useState('');
  const noticeTimer=useRef<number|undefined>(undefined);
  const notify=(text:string)=>{setResourceNotice(text);window.clearTimeout(noticeTimer.current);noticeTimer.current=window.setTimeout(()=>setResourceNotice(''),3200)};
  const dropHover=useRef<HTMLElement|null>(null);
  const [inlineEdit,setInlineEdit]=useState<{key:string;target:HTMLElement;multiline:boolean}|null>(null);
  const [contentLibraryOpen,setContentLibraryOpen]=useState(false);
  const [classLibraryOpen,setClassLibraryOpen]=useState(false),[saveClassOpen,setSaveClassOpen]=useState(false),[classMessage,setClassMessage]=useState('');
  const projectMenu=useRef<HTMLDetailsElement>(null);
  useEffect(()=>{const close=(event:PointerEvent)=>{if(projectMenu.current&&!projectMenu.current.contains(event.target as Node))projectMenu.current.open=false};const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'&&projectMenu.current)projectMenu.current.open=false};document.addEventListener('pointerdown',close);document.addEventListener('keydown',escape);return ()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',escape)}},[]);
  useEffect(()=>{localStorage.setItem(WORKSPACE_MODE_KEY,workspaceMode)},[workspaceMode]);
  useEffect(()=>{const media=window.matchMedia('(max-width:899px)');const update=()=>{setCompactWorkspace(media.matches);if(media.matches)setWorkspaceMode(mode=>mode==='split'||mode==='canvas'||mode==='design'?'edit':mode)};media.addEventListener('change',update);return ()=>media.removeEventListener('change',update)},[]);
  const [settingsOpen,setSettingsOpen]=useState(false);
  const [section, setSection] = useState<Section>('Overview');
  const [view, setView] = useState<'cover' | 'overview' | 'highlights' | 'attractions' | 'itinerary' | 'program' | 'sample' | 'pricing' | 'all'>('cover');
  const [project, setProject] = useState<ProjectData>(starterProject);
  const currentProjectRef=useRef(project);currentProjectRef.current=project;
  const [projects, setProjects] = useState<ProjectListItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'loading'|'saving'|'saved'|'local'|'error'>('loading');
  const [saveError,setSaveError]=useState('');
  const loadedVersions=useRef(new Map<string,string>());
  const activationToken=useRef(0);
  const [projectListOpen, setProjectListOpen] = useState(false);
  const [libraryOpen,setLibraryOpen]=useState(false);
  const [libraryMode,setLibraryMode]=useState<'manage'|'select'|'replace'>('manage');
  const [replaceAttractionId,setReplaceAttractionId]=useState<string|null>(null);
  const [attractionLanguage,setAttractionLanguage]=useState<'en'|'zh'>('en');
  const [activeEditKey,setActiveEditKey]=useState<string|null>(null);
  const [projectSearch, setProjectSearch] = useState('');
  const {title,subtitle,summary,destination,audience,overviewHeadline,learningIntent,overviewImage,featureValue,featureLabel,nights,showDates,startDate,highlights,coverImage,days,sampleClass,fee,currency,groupSize,groupSizeZh,clauses,pricingLanguage}=project;
  const field=<K extends keyof ProjectData>(key:K)=>(value:React.SetStateAction<ProjectData[K]>)=>setProject(current=>({
    ...current,
    [key]:typeof value==='function'?(value as (previous:ProjectData[K])=>ProjectData[K])(current[key]):value,
    updatedAt:new Date().toISOString(),
  }));
  const setTitle=field('title');
  const setSubtitle=field('subtitle');
  const setSummary=field('summary');
  const setDestination=field('destination');
  const setAudience=field('audience');
  const setOverviewHeadline=field('overviewHeadline');
  const setLearningIntent=field('learningIntent');
  const setOverviewImage=field('overviewImage');
  const setFeatureValue=field('featureValue');
  const setFeatureLabel=field('featureLabel');
  const setNights=field('nights');
  const setShowDates=field('showDates');
  const setStartDate=field('startDate');
  const setHighlights=field('highlights');
  const setCoverImage=field('coverImage');
  const setDays=field('days');
  const setSampleClass=field('sampleClass');
  const setFee=field('fee');
  const setCurrency=field('currency');
  const setGroupSize=field('groupSize');
  const setGroupSizeZh=field('groupSizeZh');
  const setClauses=field('clauses');
  const setPricingLanguage=field('pricingLanguage');
  const setAttractions=field('attractions');
  const dayArchive = useRef(project.archivedDays);
  const [selectedDay, setSelectedDay] = useState(0);
  const [zoom, setZoom] = useState(70);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState<'pdf'|'docx'|null>(null);
  const [exportError, setExportError] = useState('');
  const exportStage=useRef<HTMLDivElement>(null);
  const previewCanvas=useRef<HTMLDivElement>(null);
  const activatePreviewEdit=(key:string)=>{
    const location=resolvePreviewEditLocation(key);if(!location)return;
    setActiveEditKey(key);setSection(location.section);setView(location.view);
    if(location.dayIndex!==undefined){setItineraryMode('detail');setSelectedDay(Math.min(location.dayIndex,Math.max(0,days.length-1)));}
    if(location.attractionId)setFocusedAttractionId(location.attractionId);
    if(workspaceMode==='canvas')setPanelOpen(true);else setWorkspaceMode(compactWorkspace?'edit':'split');
  };
  const [focusedAttractionId,setFocusedAttractionId]=useState<string|null>(null);
  useEffect(()=>{
    if(!activeEditKey)return;
    const timer=window.setTimeout(()=>{
      const target=[...document.querySelectorAll<HTMLElement>('[data-editor-target]')].find(element=>element.dataset.editorTarget===activeEditKey);
      target?.scrollIntoView({behavior:'smooth',block:'center'});
      if(target instanceof HTMLInputElement||target instanceof HTMLTextAreaElement||target instanceof HTMLSelectElement)target.focus({preventScroll:true});
      document.querySelectorAll('.preview-edit-selected,.editor-edit-selected').forEach(element=>element.classList.remove('preview-edit-selected','editor-edit-selected'));
      target?.classList.add('editor-edit-selected');
      [...document.querySelectorAll<HTMLElement>('[data-edit-target]')].find(element=>element.dataset.editTarget===activeEditKey)?.classList.add('preview-edit-selected');
    },60);
    return()=>window.clearTimeout(timer);
  },[activeEditKey,section,view,selectedDay,focusedAttractionId]);
  useEffect(()=>{
    let active=true;
    void loadLocalProjects().then(async cached=>{
      if(!active)return;
      const local=cached.filter(item=>item.id);
      if(local.length){const preferred=local.find(item=>item.id===getActiveProjectId());const selected=(preferred&&hasProjectContent(preferred)?preferred:undefined)||local.find(hasProjectContent)||preferred||local[0];setProjects(local.map(projectListItem));setProject(selected);loadedVersions.current.set(selected.id,selected.updatedAt);dayArchive.current=selected.archivedDays||selected.days;setActiveProjectId(selected.id);setHydrated(true);setSaveStatus('saved');void hasPendingProject(selected.id).then(pending=>{if(active&&pending&&currentProjectRef.current.id===selected.id)setSaveStatus('local')}).catch(()=>{})}
      let cloudList:ProjectListItem[]=[];
      try{
        const list=await loadProjectList(local);if(!active)return;cloudList=list;
        setProjects(list);
        void retryPendingProjects().then(result=>{if(!active)return;if(result.conflicts){setSaveError(`${result.conflicts} 份本机方案与云端版本冲突，已保留本机副本，请先备份并核对。`);setSaveStatus('error')}else if(result.failed){setSaveError(`${result.failed} 份方案尚未同步至云端，本机副本仍保留。`);setSaveStatus('error')}else if(result.synced){setSaveError('');setSaveStatus('saved')}}).catch(()=>{});
        if(!local.length){if(!list.length){const first=starterProject();await saveProjectLocally(first);if(!active)return;setProjects([projectListItem(first)]);setProject(first);loadedVersions.current.set(first.id,first.updatedAt);setActiveProjectId(first.id);setHydrated(true);setSaveStatus('saving');void saveProject(first).then(()=>{if(active)setSaveStatus('saved')}).catch(error=>{if(active){setSaveError(String(error));setSaveStatus('error')}});return}const selected=list.find(item=>item.id===getActiveProjectId())||list[0];const token=activationToken.current;const detail=await loadProjectDetail(selected.id);if(!active||token!==activationToken.current)return;if(!detail)throw new Error('无法读取方案详情');setProject(detail);loadedVersions.current.set(detail.id,detail.updatedAt);dayArchive.current=detail.archivedDays||detail.days;setActiveProjectId(detail.id);setHydrated(true);setSaveStatus('saved')}
        else {const selected=list.find(item=>item.id===getActiveProjectId());const old=selected&&local.find(item=>item.id===selected.id);if(selected&&old&&selected.updatedAt>old.updatedAt){const detail=await loadProjectDetail(selected.id);if(active&&detail&&currentProjectRef.current===old){setProject(detail);loadedVersions.current.set(detail.id,detail.updatedAt);dayArchive.current=detail.archivedDays||detail.days}}}
      }catch(error){if(active){if(!local.length){const first=starterProject();let storageError='';try{await saveProjectLocally(first)}catch(failure){storageError=`本机存储失败：${String(failure)}；`}setProjects([projectListItem(first),...cloudList]);setProject(first);loadedVersions.current.set(first.id,first.updatedAt);setActiveProjectId(first.id);setHydrated(true);setSaveError(`${storageError}${error instanceof Error?error.message:String(error)}`)}else setSaveError(error instanceof Error?error.message:String(error));setSaveStatus('error')}}
    }).catch(error=>{if(active){setSaveError(error instanceof Error?error.message:String(error));setSaveStatus('error');setHydrated(true)}});
    return ()=>{active=false};
  },[]);
  useEffect(()=>{
    if(!hydrated)return;
    if(loadedVersions.current.get(project.id)===project.updatedAt)return;
    let active=true;
    setSaveStatus('saving');
    void saveProjectLocally(project).then(()=>{if(active&&!cloudEnabled){setSaveError('');setSaveStatus('saved')}}).catch(error=>{if(active){setSaveError(error instanceof Error?error.message:String(error));setSaveStatus('error')}});
    const timer=cloudEnabled?window.setTimeout(()=>{
      setProjects(current=>[projectListItem(project),...current.filter(item=>item.id!==project.id)].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)));
      saveProject(project).then(()=>{if(active){loadedVersions.current.set(project.id,project.updatedAt);setSaveError('');setSaveStatus('saved')}}).catch(error=>{if(active){setSaveError(error instanceof ProjectCloudSaveError?`本机副本已保存；云端同步失败：${error.message}`:error instanceof Error?error.message:String(error));setSaveStatus('error')}});
    },350):undefined;
    return ()=>{active=false;if(timer!==undefined)window.clearTimeout(timer)};
  },[project,hydrated]);
  useEffect(()=>{
    if(!hydrated||!cloudEnabled)return;
    let active=true;
    const unsubscribe=subscribeCloudTable('studio_projects',()=>{void loadLocalProjects().then(local=>loadProjectList(local)).then(async list=>{if(!active)return;setProjects(list);const current=currentProjectRef.current;const latest=list.find(item=>item.id===current.id);if(latest&&latest.updatedAt>current.updatedAt&&saveStatus==='saved'){const detail=await loadProjectDetail(current.id);if(active&&detail&&currentProjectRef.current===current&&detail.updatedAt>current.updatedAt){loadedVersions.current.set(detail.id,detail.updatedAt);setProject(detail)}}}).catch(error=>{if(active){setSaveError(error instanceof Error?error.message:String(error));setSaveStatus('error')}})});
    return()=>{active=false;unsubscribe()};
  },[hydrated,project.id,project.updatedAt,saveStatus]);
  useEffect(()=>{
    if(!cloudEnabled)return;
    let active=true;
    const retry=()=>{void retryPendingProjects().then(async result=>{
      if(!active)return;
      if(result.conflicts){setSaveError(`${result.conflicts} 份本机方案与云端版本冲突，已保留本机副本，请先备份并核对。`);setSaveStatus('error')}
      else if(result.failed){setSaveError(`${result.failed} 份方案尚未同步至云端，本机副本仍保留。`);setSaveStatus('error')}
      else if(result.synced){setSaveError('');setSaveStatus('saved')}
      const list=await loadProjectList(await loadLocalProjects());if(active)setProjects(list);
    }).catch(error=>{if(active){setSaveError(error instanceof Error?error.message:String(error));setSaveStatus('error')}})};
    window.addEventListener('online',retry);
    const timer=window.setInterval(retry,60000);
    return()=>{active=false;window.removeEventListener('online',retry);window.clearInterval(timer)};
  },[]);
  useEffect(()=>{
    if(!hydrated||projects.some(item=>item.id===project.id)||saveStatus!=='saved'||loadedVersions.current.get(project.id)!==project.updatedAt)return;
    let active=true;const previous=project;
    if(projects.length){void loadProjectDetail(projects[0].id).then(detail=>{if(active&&detail&&currentProjectRef.current===previous){setProject(detail);loadedVersions.current.set(detail.id,detail.updatedAt);setActiveProjectId(detail.id)}}).catch(error=>{if(active){setSaveError(String(error));setSaveStatus('error')}})}
    else {const first=starterProject();void saveProjectLocally(first).then(()=>{if(!active||currentProjectRef.current!==previous)return;setProjects([projectListItem(first)]);setProject(first);loadedVersions.current.set(first.id,first.updatedAt);setActiveProjectId(first.id);void saveProject(first).catch(error=>{if(active){setSaveError(String(error));setSaveStatus('error')}})}).catch(error=>{if(active){setSaveError(String(error));setSaveStatus('error')}})}
    return()=>{active=false};
  },[hydrated,projects,project.id,project.updatedAt,saveStatus]);
  const change = (fn: () => void) => fn();
  const activateProject=(next:ProjectData)=>{
    if(projectMenu.current)projectMenu.current.open=false;
    const token=++activationToken.current;setActiveEditKey(null);setFocusedAttractionId(null);setActiveProjectId(next.id);setProjectListOpen(false);setDurationNotice('');setClassMessage('');
    const apply=(detail:ProjectData)=>{if(token!==activationToken.current)return;setProject(detail);loadedVersions.current.set(detail.id,detail.updatedAt);dayArchive.current=detail.archivedDays||detail.days;setHydrated(true);const first=visibleSections(detail)[0]||'cover';setSelectedDay(0);setSection(chapterFor[first]);setView(first)};
    if(next.id===currentProjectRef.current.id){apply(currentProjectRef.current);return;}
    if((next as ProjectListItem).summaryOnly){setSaveStatus('loading');void loadProjectDetail(next.id).then(detail=>{if(!detail)throw new Error('无法读取方案详情');apply(detail);setSaveStatus('saved')}).catch(error=>{setSaveError(error instanceof Error?error.message:String(error));setSaveStatus('error')})}else apply(next);
  };
  const createProject=()=>{if(projectMenu.current)projectMenu.current.open=false;if(hydrated){setProjectListOpen(false);setCreateOpen(true)}};
  const finishCreate=(name:string,type:ProgrammeType,sections:DocumentSection[])=>{const next={...blankProject(),name,title:name,programmeType:type,sectionOrder:sections,hiddenSections:[]};setProjects(current=>[projectListItem(next),...current]);activateProject(next);setCreateOpen(false);};
  const renameProject=async(id:string,name:string)=>{
    const target=id===project.id?project:projects.find(item=>item.id===id);
    if(!target)return;
    if(!name.trim()||name===target.name)return;
    const full=(target as ProjectListItem).summaryOnly?await loadProjectDetail(id):target;if(!full)return;
    const updated={...full,name,updatedAt:new Date().toISOString()};
    setProjects(current=>current.map(item=>item.id===id?projectListItem(updated):item));
    if(id===project.id)setProject(updated);else void saveProject(updated).catch(()=>setSaveStatus('error'));
  };
  const copyProject=async(id:string)=>{
    const target=id===project.id?project:projects.find(item=>item.id===id);
    if(!target)return;
    const full=(target as ProjectListItem).summaryOnly?await loadProjectDetail(id):target;if(!full)return;
    const now=new Date().toISOString();
    const copy:ProjectData={...structuredClone(full),id:crypto.randomUUID(),name:`${full.name} 副本`,createdAt:now,updatedAt:now,isDemo:false};
    setProjects(current=>[projectListItem(copy),...current]);activateProject(copy);
  };
  const deleteProject=async(id:string)=>{
    const target=id===project.id?project:projects.find(item=>item.id===id);
    if(!target)return;
    try {
      await removeProject(id);
      const remaining=projects.filter(item=>item.id!==id);
      setProjects(remaining);
      if(id===project.id){const next=remaining[0]||blankProject();if(!remaining.length)setProjects([next]);activateProject(next);}
    } catch(error) {window.alert(deleteErrorMessage(error instanceof Error?error.message:String(error)));}
  };
  const upload = (file: File | undefined, setter: (url: string) => void) => { if (!file) return; void readImage(file).then(image=>change(()=>setter(image))).catch(error=>window.alert(error instanceof Error?error.message:'图片读取失败')); };
  const resizeDays = (count:number)=>{if(!Number.isInteger(count)||count<1||count>90||count===days.length)return;const archive=[...days,...dayArchive.current.slice(days.length)];dayArchive.current=archive;setProject(current=>({...current,archivedDays:archive,days:Array.from({length:count},(_,i)=>current.days[i]??archive[i]??{title:'',morning:'',afternoon:'',evening:''}),nights:current.nights===current.days.length-1?count-1:Math.min(current.nights,count),updatedAt:new Date().toISOString()}));setSelectedDay(i=>Math.min(i,count-1));if(hasPricingContent(fee,clauses))setDurationNotice('项目天数已变化；报价及条款均已保留，请重新核对价格、住宿和餐食。');};
  const importDays=(input:ItineraryImport,mode:ImportMode)=>{const updated=applyItineraryImport(project,input,mode);dayArchive.current=updated.archivedDays;setProject(updated);setSelectedDay(0);setItineraryMode('table');if(updated.days.length!==days.length&&hasPricingContent(fee,clauses))setDurationNotice('行程天数已变化；报价及全部费用条款均已保留，请重新核对。');};
  const restoreProjects=async(items:ProjectData[])=>{await saveProjects(items);const stored=await loadProjects();setProjects(stored);const updated=items.find(p=>p.id===project.id);if(updated)activateProject(updated);};
  const changeNights=(value:number)=>{const next=Math.min(days.length,Math.max(0,value));if(next!==nights){setNights(next);if(hasPricingContent(fee,clauses))setDurationNotice('晚数已变化；费用条款已保留，请核对住宿和餐食。');}};
  const applyClassTemplate=(data:SampleClassData,name:string)=>{
    if(hasClassContent(sampleClass)&&!window.confirm('当前项目已有课程表。确认替换标题、星期列、时间段、课程和备注？其他项目内容及模板库不变。'))return false;
    const snapshot=structuredClone(data);
    setProject(current=>{const order=sectionOrder(current);return {...current,sampleClass:snapshot,sectionOrder:order.includes('sample')?order:[...order,'sample'],hiddenSections:(current.hiddenSections||[]).filter(id=>id!=='sample'),updatedAt:new Date().toISOString()}});
    setSection('Sample class');setView('sample');if(!compactWorkspace)setWorkspaceMode('split');setClassMessage(`已应用「${name}」的独立副本。`);return true;
  };
  const changeClause=(kind:ClauseKind,items:typeof clauses[ClauseKind])=>change(()=>setClauses(current=>({...current,[kind]:items})));
  const dateFor = (day: Day, index: number) => day.date || (startDate ? new Date(new Date(`${startDate}T12:00:00`).getTime()+index*86400000).toISOString().slice(0,10) : '');
  const itineraryPages = buildItineraryPages(days);
  const fullProgramPages=programPages(days);
  const attractions=project.attractions||NO_ATTRACTIONS;
  const attractionLayout=useAttractionLayout(attractions,attractionLanguage);
  const attractionSheets=attractionLayout.pages;
  const attractionPlacement=project.attractionPlacement||'afterHighlights';
  const selectedSections=visibleSections(project);
  const navigationSections=selectedSections.filter((id,i,array)=>!(id==='itinerary'&&array.includes('program')&&array.indexOf('program')<i)&&!(id==='program'&&array.includes('itinerary')&&array.indexOf('itinerary')<i));
  const activeNavigation=navigationSections.find(id=>id===view)||navigationSections.find(id=>chapterFor[id]===section);
  useEffect(()=>{const selected=visibleSections(project);if(view!=='all'&&!selected.includes(view)){const first=selected[0];setView(first||'all');if(first)setSection(chapterFor[first]);}},[project.sectionOrder,project.hiddenSections,project.id]);
  const documentSections=exportSections(project);
  const baseChecks=exportChecks(project);
  const checks={...baseChecks,errors:[...baseChecks.errors,...(documentSections.includes('attractions')?(!attractionLayout.ready?['景点页面正在排版，请稍候。']:attractionLayout.errors):[])]};
  const warnings=[...checks.warnings,...(documentSections.includes('attractions')&&attractions.some(a=>learningDisplay(a,attractionLanguage).needsEditing)?['部分研学亮点仍为长句；可在景点编辑中填写展示用短标签，当前会完整保留原文。']:[]),...(selectedSections.includes('itinerary')&&days.some(d=>d.imageSource==='sample'&&!d.hideImage)?['行程仍有示例图片']:[]),...(durationNotice?[durationNotice]:[])];
  const sectionPages:Record<DocumentSection,{landscape?:boolean;content:React.ReactNode}[]>={
    cover:[{content:<Cover title={title} subtitle={subtitle} destination={destination} days={days.length} nights={nights} image={coverImage}/>}],
    overview:[{content:<Overview headline={overviewHeadline} summary={summary} destination={destination} audience={audience} days={days.length} nights={nights} learningIntent={learningIntent} image={overviewImage} featureValue={featureValue} featureLabel={featureLabel}/>}],
    highlights:[{content:<Highlights highlights={highlights.filter(h=>h.title||h.text||h.image)}/>}],
    attractions:attractionSheets.map((page,i)=>({content:<AttractionsPage {...page} pageNumber={i+1} language={attractionLanguage}/>})),
    program:fullProgramPages.map(page=>({landscape:true,content:<ProgramItinerary days={page.days} offset={page.offset} totalDays={days.length} destination={destination} showDates={showDates} dateFor={dateFor} nights={nights}/>})),
    sample:[{landscape:true,content:<SampleClassPage data={sampleClass}/>}],
    itinerary:itineraryPages.map((page,i)=>({content:<ItinerarySheet page={page} pageNumber={6+i} dateFor={dateFor} showDates={showDates} destination={destination} showImageWarning={false}/>})),
    pricing:[{content:<StructuredPricingPage fee={fee} currency={currency} groupSize={pricingLanguage==='zh'?groupSizeZh:groupSize} clauses={clauses} language={pricingLanguage}/>}]
  };
  const orderedPages=documentSections.flatMap(id=>sectionPages[id].map((page,i)=>({...page,key:`${id}-${i}`,section:id}))).map((page,i)=>({...page,content:React.isValidElement<{documentPage?:number}>(page.content)?React.cloneElement(page.content,{documentPage:i+1}):page.content}));
  const sectionName=(id:DocumentSection)=>id==='program'||id==='itinerary'?'行程管理':id==='overview'?'项目概览':SECTION_DEFS.find(([key])=>key===id)![1];
  const canvasPages=selectedSections.flatMap(id=>documentSections.includes(id)?orderedPages.filter(page=>page.section===id):[{key:`${id}-empty`,section:id,landscape:id==='program'||id==='sample',content:<div className="canvas-empty-page"><strong>{sectionName(id)}</strong><span>这一页还没有内容</span><em>点这里开始填写</em></div>}]);
  const previewPages=workspaceMode==='canvas'?canvasPages:workspaceMode==='preview'||view==='all'?orderedPages:orderedPages.filter(page=>page.section===view);
  const fitPreviewWidth=()=>{const canvas=previewCanvas.current;if(!canvas||canvas.clientWidth===0||!previewPages.length)return;const style=getComputedStyle(canvas);const available=canvas.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-4;const width=previewPages.some(page=>page.landscape)?750:530;setZoom(Math.max(10,Math.min(100,Math.floor(available/width*72))));};
  useEffect(()=>{const canvas=previewCanvas.current;if(!canvas)return;const observer=new ResizeObserver(()=>{fitPreviewWidth();});observer.observe(canvas);fitPreviewWidth();return ()=>observer.disconnect();},[view,workspaceMode,project.id,previewPages.some(page=>page.landscape),Boolean(previewPages.length)]);
  const exportData=():ExportData=>({title,subtitle,destination,audience,days,nights,summary,overviewHeadline,learningIntent,featureValue,featureLabel,coverImage,overviewImage,highlights,sampleClass,fee,currency,groupSize:pricingLanguage==='zh'?groupSizeZh:groupSize,clauses,language:pricingLanguage,showDates,dateFor,attractions,attractionPlacement,attractionLanguage,attractionLayout:attractionSheets,documentSections});
  const runExport=async(format:'pdf'|'docx')=>{
    if(checks.errors.length){setExportError('请先修正阻止导出的问题。');return;}
    setExportBusy(format);setExportError('');
    try {
      const {createDocx,createPdf,download,fileBase}=await loadExport();
      const blob=format==='pdf'?await createPdf(exportStage.current!):await createDocx(exportData());
      download(blob,`${fileBase(title)}.${format==='pdf'?'pdf':'docx'}`);
      setExportOpen(false);
    } catch(error) {setExportError(error instanceof Error?error.message:String(error));}
    finally {setExportBusy(null);}
  };
  const openSection=(id:DocumentSection)=>{setActiveEditKey(null);setSection(chapterFor[id]);setView(id);if(workspaceMode==='canvas'){setPanelOpen(true);window.setTimeout(()=>previewCanvas.current?.querySelector(`.paper-wrap[data-section="${id}"]`)?.scrollIntoView({behavior:'smooth',block:'start'}),30)}};
  const inlineValue=(key:string):string=>{
    if(key==='cover-title')return title;if(key==='cover-subtitle')return subtitle;if(key==='overview-headline')return overviewHeadline;if(key==='overview-summary')return summary;
    const day=/^itinerary:(\d+):(title|morning|afternoon|evening)$/.exec(key);if(day)return days[Number(day[1])]?.[day[2] as 'title']||'';
    const item=/^attraction:(.+):(name|description)$/.exec(key);if(item){const a=attractions.find(x=>x.id===item[1]);if(!a)return '';const zh=attractionLanguage==='zh';return item[2]==='name'?(zh?a.nameZh||a.nameEn:a.nameEn||a.nameZh):(zh?a.descriptionZh||a.descriptionEn:a.descriptionEn||a.descriptionZh);}
    return '';
  };
  const commitInline=(key:string,value:string)=>{
    if(key==='cover-title')return setTitle(value);if(key==='cover-subtitle')return setSubtitle(value);if(key==='overview-headline')return setOverviewHeadline(value);if(key==='overview-summary')return setSummary(value);
    const day=/^itinerary:(\d+):(title|morning|afternoon|evening)$/.exec(key);if(day)return setDays(current=>current.map((d,i)=>i===Number(day[1])?{...d,[day[2]]:value}:d));
    const item=/^attraction:(.+):(name|description)$/.exec(key);if(item){const field=item[2]==='name'?(attractionLanguage==='zh'?'nameZh':'nameEn'):(attractionLanguage==='zh'?'descriptionZh':'descriptionEn');setAttractions(current=>(current||[]).map(a=>a.id===item[1]?{...a,[field]:value,updatedAt:new Date().toISOString()}:a));}
  };
  const nameIn=(item:Attraction)=>attractionLanguage==='zh'?item.nameZh||item.nameEn:item.nameEn||item.nameZh;
  const placeImage=(src:string,target:ImageDropTarget)=>{
    if(target.kind==='cover')setCoverImage(src);
    else if(target.kind==='overview')setOverviewImage(src);
    else if(target.kind==='day'){if(target.index>=days.length)return;setDays(current=>current.map((d,i)=>i===target.index?{...d,image:src,imageSource:'uploaded',hideImage:false}:d));}
    else setAttractions(current=>(current||[]).map(a=>a.id===target.id?{...a,images:[src,...a.images.filter(image=>image!==src)],coverIndex:0,updatedAt:new Date().toISOString()}:a));
    const name=target.kind==='attraction'?nameIn((attractions.find(a=>a.id===target.id)||{nameZh:'',nameEn:''}) as Attraction):'';
    notify(`图片已放到${imageTargetLabel(target,name)}`);
  };
  const addResourceAttraction=(item:Attraction)=>{
    if(attractions.some(a=>a.libraryId===item.id)){notify(`「${nameIn(item)}」已在景点页中`);return;}
    setAttractions(current=>applyAttractionSelection(current||[],[item],null,days));notify(`已把「${nameIn(item)}」加入景点页`);
  };
  const clearDropHover=()=>{dropHover.current?.classList.remove('drop-hover');dropHover.current=null};
  const canvasDropTarget=(element:HTMLElement)=>element.closest<HTMLElement>('[data-edit-target]')||element.closest<HTMLElement>('.paper-wrap');
  const canvasDragOver=(event:React.DragEvent<HTMLElement>)=>{
    const types=Array.from(event.dataTransfer.types);if(!types.includes(IMAGE_DRAG_TYPE)&&!types.includes(ATTRACTION_DRAG_TYPE)&&!types.includes('Files'))return;
    event.preventDefault();event.dataTransfer.dropEffect='copy';const target=canvasDropTarget(event.target as HTMLElement);if(target!==dropHover.current){clearDropHover();if(target){target.classList.add('drop-hover');dropHover.current=target}}
  };
  const canvasDrop=async(event:React.DragEvent<HTMLElement>)=>{
    event.preventDefault();clearDropHover();
    const element=event.target as HTMLElement,key=element.closest<HTMLElement>('[data-edit-target]')?.dataset.editTarget||'',section=element.closest<HTMLElement>('.paper-wrap')?.dataset.section;
    const attractionId=event.dataTransfer.getData(ATTRACTION_DRAG_TYPE);
    if(attractionId){
      let found:Attraction[]=[];try{found=await loadAttractionDetails([attractionId],false)}catch{/* try the cloud next */}if(!found.length){try{found=await loadAttractionDetails([attractionId])}catch{/* reported below */}}
      const item=found[0];if(!item){notify('这个景点暂时载入不了，请稍后再试');return;}
      const slot=textDropSlot(key);
      if(slot){const name=nameIn(item);setDays(current=>current.map((d,i)=>i===slot.index?{...d,[slot.field]:appendName(d[slot.field]||'',name,attractionLanguage)}:d));if(!attractions.some(a=>a.libraryId===item.id))setAttractions(current=>applyAttractionSelection(current||[],[item],null,days));notify(`已把「${name}」写进第 ${slot.index+1} 天，并加入景点页`);return;}
      addResourceAttraction(item);return;
    }
    let src=event.dataTransfer.getData(IMAGE_DRAG_TYPE);
    const file=Array.from(event.dataTransfer.files).find(f=>f.type.startsWith('image/'));
    if(!src&&file){try{src=await readImage(file)}catch{notify('这张图片读不了，请换一张');return;}}
    if(!src)return;
    const target=imageDropTarget(key,section);
    if(!target){notify('图片可以放到封面、概览页、每日行程或景点上');return;}
    placeImage(src,target);
  };
  const projectImages=[...(coverImage?[{src:coverImage,label:'封面图片'}]:[]),...(overviewImage?[{src:overviewImage,label:'概览图片'}]:[]),...days.flatMap((d,i)=>d.image&&d.imageSource!=='sample'?[{src:d.image,label:`第 ${i+1} 天图片`}]:[]),...attractions.flatMap(a=>a.images.map(src=>({src,label:nameIn(a)})))];
  const canvasClick=(event:React.MouseEvent<HTMLElement>|React.KeyboardEvent<HTMLElement>)=>{
    const element=event.target as HTMLElement;const target=element.closest<HTMLElement>('[data-edit-target]');const key=target?.dataset.editTarget||'';
    if(workspaceMode==='canvas'){
      const inline=target&&inlineTextTarget(key);
      if(target&&inline){event.preventDefault();setInlineEdit({key,target,multiline:inline.multiline});const location=resolvePreviewEditLocation(key);if(location){setSection(location.section);setView(location.view)}return;}
      if(target){event.preventDefault();activatePreviewEdit(key);return;}
      const page=element.closest<HTMLElement>('.paper-wrap')?.dataset.section as DocumentSection|undefined;if(page)openSection(page);
      return;
    }
    if(target){event.preventDefault();activatePreviewEdit(key)}
  };
  return <div className={`app-shell studio-shell mode-${workspaceMode}`}>
    <aside className="sidebar studio-rail">
      <div className="brand"><BrandLogo variant="sidebar"/></div>
      <nav aria-label="主导航"><button className="nav active" onClick={()=>setProjectListOpen(true)}><FileText size={19}/><span>我的方案</span></button><button className="nav" onClick={()=>{setReplaceAttractionId(null);setContentLibraryOpen(true)}}><BookOpen size={19}/><span>资源库</span></button><button className="nav" onClick={()=>setSettingsOpen(true)}><Settings2 size={19}/><span>设置</span></button></nav>
    </aside>
    <main className="main-area">
      <header className="topbar">
        <details className="project-switcher" ref={projectMenu}><summary aria-label="切换项目"><strong>{projectLabel(project)}</strong><ChevronDown size={14}/></summary><div><span>最近方案</span>{projects.slice(0,5).map(item=><button key={item.id} className={item.id===project.id?'current':''} onClick={()=>activateProject(item)}>{projectLabel(item)}</button>)}<button onClick={createProject} disabled={!hydrated}><Plus size={14}/> 新建方案</button><button onClick={()=>{if(projectMenu.current)projectMenu.current.open=false;setProjectListOpen(true)}}>管理所有方案</button></div></details>
        <div className="workspace-modes" role="group" aria-label="工作空间模式">{([['canvas','画布编辑',<MousePointerClick size={14}/>],['edit','专注编辑',<PanelLeftClose size={14}/>],['split','分栏预览',<LayoutTemplate size={14}/>],['preview','全屏预览',<FileText size={14}/>]] as const).map(([id,label,icon])=><button key={id} aria-pressed={workspaceMode===id} disabled={(id==='split'||id==='canvas')&&compactWorkspace} title={(id==='split'||id==='canvas')&&compactWorkspace?'窄屏请使用专注编辑或全屏预览':label} onClick={()=>{setInlineEdit(null);setWorkspaceMode(id)}}>{icon}<span>{label}</span></button>)}</div>
        <button className={`design-mode-entry${workspaceMode==='design'?' is-on':''}`} aria-pressed={workspaceMode==='design'} disabled={compactWorkspace} title={compactWorkspace?'新版设计需要宽一点的屏幕':'新版设计：像 Canva 一样自由排版'} onClick={()=>{setInlineEdit(null);setWorkspaceMode(workspaceMode==='design'?'canvas':'design')}}><Palette size={14}/><span>新版设计</span><b>新</b></button>
        <div className="top-actions"><span className={`save-state${saveStatus==='error'?' is-error':''}`} role="status" title={saveStatus==='error'?saveError:undefined}>{saveStatus==='error'?<CloudOff size={14}/>:<Check size={14}/>}{saveStatus==='saved'?'已自动保存':saveStatus==='saving'?'正在保存…':saveStatus==='local'?'仅本机保存，等待云端同步':saveStatus==='loading'?'正在读取项目…':syncErrorSummary(saveError)}</span><details className="mobile-main-menu"><summary aria-label="主导航"><MoreHorizontal size={18}/></summary><div><button onClick={()=>setProjectListOpen(true)}>我的方案</button><button onClick={()=>setContentLibraryOpen(true)}>资源库</button><button onClick={()=>setSettingsOpen(true)}>设置</button></div></details>{workspaceMode!=='design'&&<button className="export-primary" onClick={()=>{setExportError('');setExportOpen(true)}}><FileDown size={16}/> 导出方案</button>}</div>
      </header>
      {workspaceMode==='design'?<React.Suspense fallback={<div className="design-loading">正在打开新版设计…</div>}><DesignStudio project={project} onChange={doc=>field('design')(doc)} onOpenLibrary={()=>{setReplaceAttractionId(null);setContentLibraryOpen(true)}}/></React.Suspense>:
      <div className={`workspace mode-${workspaceMode} ${panelOpen?'panel-open':''} ${(section==='Daily itinerary'&&itineraryMode==='table')||section==='Sample class'?'wide-editor':''}`}>
        <nav className="chapter-nav" aria-label="方案章节"><span>方案内容</span>{navigationSections.map(id=><button key={id} className={activeNavigation===id?'selected':''} onClick={()=>openSection(id)}>{sectionName(id)}</button>)}<button className="manage-sections" onClick={()=>setStructureOpen(true)}>＋ 管理内容板块</button></nav>
        <section className="editor">
          {workspaceMode==='canvas'&&<div className="canvas-panel-head"><strong>{activeNavigation?sectionName(activeNavigation):'编辑'}</strong><button aria-label="收起编辑面板" title="收起编辑面板" onClick={()=>{setPanelOpen(false);setActiveEditKey(null)}}>×</button></div>}
          {activeEditKey&&workspaceMode!=='canvas'&&<div className="click-edit-banner" role="status"><span>已定位到对应编辑项，右侧内容可直接修改。</span><button onClick={()=>{setView('all');setWorkspaceMode('preview')}}>返回全案预览</button><button className="click-edit-dismiss" aria-label="清除编辑定位" onClick={()=>setActiveEditKey(null)}>×</button></div>}
          {project.isDemo&&<div className="sample-note"><Sparkles size={16}/><span>演示内容 · 发送前请核实活动、图片与费用。</span></div>}
          {durationNotice&&<div className="duration-notice" role="status">{durationNotice}<button aria-label="关闭时长提醒" onClick={()=>setDurationNotice('')}>×</button></div>}{selectedSections.length===0?<div className="empty-detail">所有板块均已隐藏。<button onClick={()=>setStructureOpen(true)}>恢复内容板块</button></div>:<div className="editor-card">
            {section === 'Overview' && <><div className="card-top"><div><div className="eyebrow">方案的第一印象</div><h2>项目基本信息与概览</h2></div><span className="step">01 / 06</span></div>
              <label className="field-label">项目名称（英文或中文）</label><input data-editor-target="cover-title" className={`line-input title-input ${activeEditKey==='cover-title'?'editor-target-active':''}`} value={title} onChange={e => change(() => setTitle(e.target.value))}/>
              <label className="field-label">封面副标题</label><input data-editor-target="cover-subtitle" className={`line-input ${activeEditKey==='cover-subtitle'?'editor-target-active':''}`} value={subtitle} onChange={e => change(() => setSubtitle(e.target.value))}/>
              <div className="settings-grid"><label>目的地<input value={destination} onChange={e=>change(()=>setDestination(e.target.value))}/></label><label>目标学生群体<input value={audience} onChange={e=>change(()=>setAudience(e.target.value))}/></label><label>天数（1–90）<input aria-label="天数" type="number" min="1" max="90" value={days.length} onChange={e=>resizeDays(Number(e.target.value))}/></label><label>晚数<input aria-label="晚数" type="number" min="0" max={days.length} value={nights} onChange={e=>changeNights(Number(e.target.value))}/></label></div>
              {selectedSections.includes('overview')&&<><label className="field-label">概览页标题</label><input data-editor-target="overview-headline" className={`line-input ${activeEditKey==='overview-headline'?'editor-target-active':''}`} value={overviewHeadline} onChange={e=>change(()=>setOverviewHeadline(e.target.value))}/>
              <label className="field-label">项目简介</label><textarea data-editor-target="overview-summary" className={`prose-input ${activeEditKey==='overview-summary'?'editor-target-active':''}`} value={summary} onChange={e => change(() => setSummary(e.target.value))}/>
              <label className="field-label">学习方向概述</label><textarea className="prose-input short" value={learningIntent} onChange={e=>change(()=>setLearningIntent(e.target.value))}/>
              <div className="settings-grid"><label>特色数据<input value={featureValue} onChange={e=>change(()=>setFeatureValue(e.target.value))}/></label><label>特色数据说明<input value={featureLabel} onChange={e=>change(()=>setFeatureLabel(e.target.value))}/></label></div>
              <button data-editor-target="overview-image" className={`image-action ${activeEditKey==='overview-image'?'editor-target-active':''}`} onClick={() => document.getElementById('overview-upload')?.click()}><ImagePlus size={16}/> {overviewImage?'替换概览图片':'上传概览图片'}</button><input id="overview-upload" type="file" accept="image/*" hidden onChange={e => upload(e.target.files?.[0], setOverviewImage)}/>
              </>}<button data-editor-target="cover-image" className={`image-action ${activeEditKey==='cover-image'?'editor-target-active':''}`} onClick={() => document.getElementById('cover-upload')?.click()}><ImagePlus size={16}/> {coverImage?'替换封面图片':'上传封面图片'}</button><input id="cover-upload" type="file" accept="image/*" hidden onChange={e => upload(e.target.files?.[0], setCoverImage)}/>
            </>}
            {section === 'Highlights' && <><div className="card-top"><div><div className="eyebrow">让学校记住的体验</div><h2>项目亮点</h2></div><span className="step">02 / 06</span></div><p className="helper">未提供合适图片的亮点会使用无图卡片。请上传与实际活动相符的照片。</p>{highlights.map((highlight,index) => <div className="highlight-editor" key={index}><label className="highlight-upload" title="上传亮点图片">{highlight.image?<img src={highlight.image} alt="亮点图片"/>:<span className="upload-placeholder"><ImagePlus size={19}/>上传</span>}<span><ImagePlus size={14}/>{highlight.image?'换图':'选图'}</span><input type="file" accept="image/*" onChange={e=>upload(e.target.files?.[0],url=>setHighlights(current=>current.map((item,itemIndex)=>itemIndex===index?{...item,image:url}:item)))}/></label><div><span>亮点 {highlight.num}</span><input value={highlight.title} onChange={e => change(() => setHighlights(highlights.map((item,itemIndex) => itemIndex===index ? {...item,title:e.target.value}:item)))}/><textarea value={highlight.text} onChange={e => change(() => setHighlights(highlights.map((item,itemIndex) => itemIndex===index ? {...item,text:e.target.value}:item)))}/></div></div>)}<button className="image-action" onClick={()=>change(()=>setHighlights(current=>[...current,{num:String(current.length+1).padStart(2,'0'),title:'',text:''}]))}><Plus size={16}/> 新增项目亮点</button></>}
            {section === 'Attractions' && <>{attractionLayout.errors.map(error=><p key={error} className="attraction-layout-notice" role="alert">{error}</p>)}{attractionLayout.ready&&attractionSheets.some((p,i)=>p.items.length===1&&(i!==attractionSheets.length-1||attractions.length%2===0))&&<p className="attraction-layout-notice" role="status">部分内容超过双景点容量，已自动采用单景点页，文字完整保留。</p>}<AttractionsSection items={attractions} onChange={setAttractions} focusItemId={focusedAttractionId} onOpenLibrary={()=>{setReplaceAttractionId(null);setLibraryMode('select');setLibraryOpen(true)}} onReplace={id=>{setReplaceAttractionId(id);setLibraryMode('replace');setLibraryOpen(true)}} placement={attractionPlacement} onPlacement={value=>{setProject(current=>{if(current.sectionOrder===undefined)return {...current,attractionPlacement:value,updatedAt:new Date().toISOString()};const next:DocumentSection[]=sectionOrder(current).filter(id=>id!=='attractions');const target=value==='afterHighlights'?'highlights':value==='afterItinerary'?'itinerary':'pricing';const i=next.indexOf(target);next.splice(i<0?next.length:value==='beforePricing'?i:i+1,0,'attractions');return {...current,attractionPlacement:value,sectionOrder:next,updatedAt:new Date().toISOString()};});setView('all');}}/></> }
            {section === 'Learning objectives' && <><div className="card-top"><div><div className="eyebrow">项目的教育价值</div><h2>学习目标</h2></div><span className="step">03 / 06</span></div><p className="helper">填写学习目标或学习方向，右侧项目概览会同步显示。</p><textarea className="prose-input tall" aria-label="学习目标内容" value={learningIntent} onChange={e=>change(()=>setLearningIntent(e.target.value))} placeholder="填写学习目标…"/></>}
            {section === 'Daily itinerary' && <><div className="card-top"><div><div className="eyebrow">逐日安排</div><h2>行程管理</h2></div><span className="step">04 / 06</span></div><ItineraryManager days={days} onChange={setDays} onImport={importDays} mode={itineraryMode} setMode={setItineraryMode} onSelect={setSelectedDay} onResize={resizeDays} dateFor={dateFor}/>{itineraryMode==='detail'&&<><div className="itinerary-date-options"><label className="date-toggle"><input type="checkbox" checked={showDates} onChange={e=>change(()=>setShowDates(e.target.checked))}/> 在完整行程表中显示日期</label>{showDates&&<DateField label="项目开始日期（可逐日修改）" value={startDate} onChange={value=>change(()=>setStartDate(value))}/>}</div><div className="day-select"><button onClick={() => setSelectedDay(Math.max(0,selectedDay-1))}><ChevronLeft size={16}/></button><span>第 {String(selectedDay+1).padStart(2,'0')} 天 <small>共 {days.length} 天 · 预览排为 {itineraryPages.length} 页</small></span><button onClick={() => setSelectedDay(Math.min(days.length-1,selectedDay+1))}><ChevronRight size={16}/></button></div><label className="field-label">当日城市</label><input className="line-input" value={days[selectedDay].city||''} onChange={e=>setDays(current=>current.map((d,i)=>i===selectedDay?{...d,city:e.target.value}:d))}/>{showDates&&<DateField label="当日日期" value={dateFor(days[selectedDay],selectedDay)} onChange={value=>change(()=>setDays(days.map((day,index)=>index===selectedDay?{...day,date:value}:day)))}/>}<label className="field-label">当日主题（英文或中文）</label><input data-editor-target={`itinerary:${selectedDay}:title`} className={`line-input ${activeEditKey===`itinerary:${selectedDay}:title`?'editor-target-active':''}`} value={days[selectedDay].title} onChange={e=>change(()=>setDays(days.map((day,index)=>index===selectedDay?{...day,title:e.target.value}:day)))}/><details className="advanced-options"><summary>行程版式设置</summary><label className="field-label">展示版式</label><select className="line-input" aria-label="展示版式" value={days[selectedDay].layout||'auto'} onChange={e=>change(()=>setDays(days.map((day,index)=>index===selectedDay?{...day,layout:e.target.value as DayLayout}:day)))}><option value="auto">智能选择（抵达／返程日紧凑）</option><option value="editorial">Editorial · 图文</option><option value="compact">Compact · 紧凑</option><option value="school">School Schedule · 校园课程</option></select><p className="helper">当前版式：{resolvedLayout(days[selectedDay],selectedDay,days.length)}。连续且内容相同的 School Schedule 会合并展示。</p></details>{(['morning','afternoon','evening'] as const).map((slot,index)=><React.Fragment key={slot}><label className="field-label">{['上午活动','下午活动','晚间活动'][index]}</label><input data-editor-target={`itinerary:${selectedDay}:${slot}`} className="line-input" value={days[selectedDay][slot]} onChange={e=>change(()=>setDays(days.map((day,dayIndex)=>dayIndex===selectedDay?{...day,[slot]:e.target.value}:day)))}/></React.Fragment>)}<div className="meal-editors">{(['breakfast','lunch','dinner'] as const).map((meal,index)=><label key={meal}>{['早餐','午餐','晚餐'][index]}<select value={days[selectedDay][meal]||''} onChange={e=>change(()=>setDays(days.map((day,dayIndex)=>dayIndex===selectedDay?{...day,[meal]:e.target.value}:day)))}><option value="">未填写</option><option value="Included">提供</option><option value="At Own Expense">自费</option><option value="Not Included">不包含</option></select></label>)}</div><div className="day-image-editor" data-editor-target={`itinerary:${selectedDay}:image`} tabIndex={-1}><div><strong>当日图片</strong><p>{days[selectedDay].image ? days[selectedDay].imageSource==='sample'?'示例图片 · 正式使用前需替换':'已上传图片':'无图排版 · 不自动填充'}</p></div>{days[selectedDay].image&&!days[selectedDay].hideImage&&<img src={days[selectedDay].image} alt="当日图片"/>}<label className="day-upload"><ImagePlus size={15}/> 上传／替换<input type="file" accept="image/*" onChange={e=>upload(e.target.files?.[0],url=>setDays(current=>current.map((day,index)=>index===selectedDay?{...day,image:url,imageSource:'uploaded',hideImage:false}:day)))}/></label>{days[selectedDay].image&&<button onClick={()=>change(()=>setDays(current=>current.map((day,index)=>index===selectedDay?{...day,hideImage:!day.hideImage}:day)))}>{days[selectedDay].hideImage?'显示图片':'隐藏图片'}</button>}{days[selectedDay].image&&<button onClick={()=>change(()=>setDays(current=>current.map((day,index)=>index===selectedDay?{...day,image:undefined,imageSource:undefined,hideImage:false}:day)))}>移除</button>}</div><button className="image-action" onClick={()=>setView(selectedSections.includes('itinerary')?'itinerary':'program')}><FileText size={16}/> {selectedSections.includes('itinerary')?'查看自动分页效果':'查看完整行程表'}</button><label className="field-label">内部备注（不进入客户文件）</label><textarea className="prose-input" value={days[selectedDay].notes||''} onChange={e=>setDays(current=>current.map((d,i)=>i===selectedDay?{...d,notes:e.target.value}:d))}/></>}</>}
            {section === 'Sample class' && <><div className="card-top"><div><div className="eyebrow">校园课程示例</div><h2>示例课程表</h2></div><span className="step">05 / 06</span></div>{classMessage&&<p className="class-action-message" role="status">{classMessage}</p>}<SampleClassEditor data={sampleClass} onChange={next=>change(()=>setSampleClass(next))} onInsertTemplate={()=>{setClassMessage('');setClassLibraryOpen(true)}} onSaveTemplate={()=>setSaveClassOpen(true)}/></>}
            {section === 'Pricing & details' && <><div className="card-top"><div><div className="eyebrow">客户需要了解的细节</div><h2>报价与说明</h2></div><span className="step">06 / 06</span></div>{project.isDemo&&<div className="sample-note">演示报价 · 发送前请核对。</div>}<div className="settings-grid"><label>每生报价<input type="number" min="0" value={fee} onChange={e=>change(()=>setFee(e.target.value))}/></label><label>币种（不自动换算）<select value={currency} onChange={e=>change(()=>setCurrency(e.target.value))}><option>RMB</option><option>USD</option><option>THB</option><option>HKD</option><option>SGD</option><option value="GBP">GBP (£)</option></select></label></div><label className="field-label">团组人数与教师条件 · English</label><textarea className="prose-input short" value={groupSize} onChange={e=>change(()=>setGroupSize(e.target.value))}/><label className="field-label">团组人数与教师条件 · 中文</label><textarea className="prose-input short" value={groupSizeZh} onChange={e=>change(()=>setGroupSizeZh(e.target.value))}/><div className="fee-language"><span>费用页预览语言</span><button className={pricingLanguage==='en'?'active':''} onClick={()=>setPricingLanguage('en')}>English</button><button className={pricingLanguage==='zh'?'active':''} onClick={()=>setPricingLanguage('zh')}>中文</button></div>{(['notes','included','excluded'] as ClauseKind[]).map(kind=><ClauseEditor key={kind} kind={kind} items={clauses[kind]} days={days} nights={nights} onChange={items=>changeClause(kind,items)}/>)}</>}
          </div>}
        </section>
        <section className="preview">
          <div className="preview-toolbar"><div><span className="eyebrow">实时文档</span><h2>{workspaceMode==='preview'?'全案预览':workspaceMode==='canvas'?'方案画布':'客户方案预览'}</h2><small className="click-edit-help">{workspaceMode==='canvas'?'点文字直接修改；从资源库把景点或图片拖到页面上；点页面其他地方打开编辑面板':'点击标题、行程或景点内容可直接编辑'}</small></div><div className="preview-controls"><select aria-label="预览板块" hidden={workspaceMode==='preview'||workspaceMode==='canvas'} value={view} onChange={e=>{const next=e.target.value as typeof view;setView(next);if(next!=='all')setSection(chapterFor[next])}}><option value="all">全案预览</option>{selectedSections.map(id=><option key={id} value={id}>{SECTION_DEFS.find(([key])=>key===id)![1]}</option>)}</select>{workspaceMode==='canvas'&&<button className={`resource-toggle${resourceOpen?' active':''}`} aria-pressed={resourceOpen} onClick={()=>setResourceOpen(!resourceOpen)}><Library size={15}/>资源库</button>}<button className="icon-button" aria-label="缩小" onClick={()=>setZoom(Math.max(10,zoom-10))}><ZoomOut size={17}/></button><button className="zoom-label fit-preview" aria-label="适应页面宽度" title="点击适应页面宽度" onClick={fitPreviewWidth}>{zoom}%</button><button className="icon-button" aria-label="放大" onClick={()=>setZoom(Math.min(100,zoom+10))}><ZoomIn size={17}/></button></div></div>
          <div className="canvas-scroll" ref={previewCanvas} onClick={canvasClick} onDragOver={workspaceMode==='canvas'?canvasDragOver:undefined} onDragLeave={event=>{if(!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node))clearDropHover()}} onDrop={workspaceMode==='canvas'?event=>void canvasDrop(event):undefined} onKeyDown={event=>{if(event.key!=='Enter'&&event.key!==' ')return;if((event.target as HTMLElement).closest('[data-edit-target]'))canvasClick(event)}}>{previewPages.length===0?<div className="empty-detail">尚无可预览内容，空白或隐藏板块不会导出。</div>:<div className="all-document-pages">{previewPages.map((page,pageIndex)=><div className={`paper-wrap${workspaceMode==='canvas'&&panelOpen&&page.section===activeNavigation?' is-current':''}`} data-section={page.section} data-label={`${pageIndex+1} · ${SECTION_DEFS.find(([key])=>key===page.section)?.[1]||''}`} key={page.key} style={{width:`${zoom/72*(page.landscape?750:530)}px`,height:`${zoom/72*(page.landscape?530:750)}px`}}><div className={`paper ${page.landscape?'landscape':''}`} style={{transform:`scale(${zoom/72})`}}>{page.content}</div></div>)}</div>}<span className="page-caption">{workspaceMode==='preview'?'全案预览':view==='program'?`${fullProgramPages.length} 页 · A4 横向`:view==='itinerary'?`${itineraryPages.length} 页 · A4 纵向`:view==='attractions'?`${attractionSheets.length} 页 · A4 纵向`:view==='sample'?'A4 横向':'A4 纵向'} · 全案 {orderedPages.length} 页</span>{inlineEdit&&previewCanvas.current&&<InlineTextEditor key={inlineEdit.key} target={inlineEdit.target} container={previewCanvas.current} value={inlineValue(inlineEdit.key)} multiline={inlineEdit.multiline} label="在页面上直接修改文字" onCommit={value=>commitInline(inlineEdit.key,value)} onClose={()=>setInlineEdit(null)}/>}</div>
          <div className="preview-footer"><span><span className="green-dot"/> 实时预览</span>{(view==='attractions'||workspaceMode==='preview')&&selectedSections.includes('attractions')&&<button className="attraction-lang-button" onClick={()=>setAttractionLanguage(attractionLanguage==='en'?'zh':'en')}>{attractionLanguage==='en'?'English · 切换中文':'中文 · Switch English'}</button>}</div>
        </section>
        {workspaceMode==='canvas'&&resourceOpen&&<ResourceDrawer attractions={attractions} projectImages={projectImages} days={days.length} notice={resourceNotice} onAdd={addResourceAttraction} onUseImage={placeImage} onOpenLibrary={()=>{setLibraryMode('manage');setLibraryOpen(true)}} onClose={()=>setResourceOpen(false)}/>}
      </div>}
    </main>
    {settingsOpen&&<div className="studio-settings-backdrop" onClick={()=>setSettingsOpen(false)}><section className="studio-settings" role="dialog" aria-modal="true" aria-label="设置" onClick={event=>event.stopPropagation()}><header><h2>设置与数据</h2><button onClick={()=>setSettingsOpen(false)}>关闭</button></header><CloudSyncPanel/><details><summary>项目备份与恢复</summary><ProjectBackupPanel projects={[project,...projects.filter(p=>p.id!==project.id)]} loadAllProjects={loadAllProjectsForBackup} loadLocalProjects={loadLocalProjectsForBackup} onRestore={restoreProjects}/></details><h3>资源库备份</h3><p>独立课表库请在「资源库 → 课程表模板 → 更多」备份。项目备份只包含项目内课表副本。</p><button onClick={()=>{setSettingsOpen(false);setClassLibraryOpen(true)}}>打开课表模板库</button><h3>景点资源备份</h3><p>在景点库右上角「更多」中导出或恢复包含图片的完整资源备份。恢复时会更新同 ID 资料。</p><button onClick={()=>{setSettingsOpen(false);setReplaceAttractionId(null);setLibraryMode('manage');setLibraryOpen(true)}}>打开景点资源库</button><details><summary>当前能力说明</summary><p>内容板块可在章节导航底部管理，隐藏不删除内容。</p><p>顶部可切换专注编辑、分栏预览和全屏预览；分栏时可拖动编辑区右边缘调整宽度。图片与文案较长时，请在导出前检查分页。</p></details></section></div>}
    {attractionLayout.probe}
    <div className="export-stage" ref={exportStage} data-attraction-layout-ready={attractionLayout.ready} aria-hidden="true">{orderedPages.map(page=><div key={page.key} data-section={page.section} className={`export-page ${page.landscape?'landscape':''}`}>{page.content}</div>)}</div>
    {createOpen&&<CreateProjectDialog onClose={()=>setCreateOpen(false)} onCreate={finishCreate}/>}
    {structureOpen&&<SectionManager project={project} onClose={()=>setStructureOpen(false)} onChange={(order,hidden)=>{setProject(current=>({...current,sectionOrder:order,hiddenSections:hidden,updatedAt:new Date().toISOString()}));const visible=order.filter(id=>!hidden.includes(id));const next=visible.find(id=>id===view)||visible.find(id=>chapterFor[id]===section)||visible[0];if(next){setSection(chapterFor[next]);setView(next)}else setView('all');}}/>}
    {classLibraryOpen&&<ClassTemplateLibrary onClose={()=>setClassLibraryOpen(false)} onApply={applyClassTemplate}/>}
    {saveClassOpen&&<SaveClassTemplateDialog data={sampleClass} projectName={project.name} onClose={()=>setSaveClassOpen(false)} onSaved={name=>{setSaveClassOpen(false);setClassMessage(`已保存为课表模板「${name}」。`);}}/>}
    {contentLibraryOpen&&<ContentLibrary project={project} onClose={()=>setContentLibraryOpen(false)} onAttractions={()=>{setContentLibraryOpen(false);setReplaceAttractionId(null);setLibraryMode('manage');setLibraryOpen(true)}} onClassTemplates={()=>{setContentLibraryOpen(false);setClassLibraryOpen(true)}} onChangeClauses={changeClause}/>}
    {libraryOpen&&<AttractionsLibrary mode={libraryMode} onClose={()=>{setLibraryOpen(false);setReplaceAttractionId(null)}} onAdd={items=>{setAttractions(current=>applyAttractionSelection(current||[],items,replaceAttractionId,days));setReplaceAttractionId(null)}}/> }
    {projectListOpen&&<ProjectListDialog projects={projects} activeId={project.id} search={projectSearch} setSearch={setProjectSearch} onOpen={activateProject} onNew={createProject} onRename={renameProject} onCopy={copyProject} onDelete={id=>{void deleteProject(id)}} onClose={()=>setProjectListOpen(false)}/>}
    {exportOpen&&<ExportDialog errors={checks.errors} warnings={warnings} busy={exportBusy} error={exportError} onClose={()=>setExportOpen(false)} onExport={runExport}/>}
  </div>;
}
function PaperFooter({page}:{page:string}) {return <div className="paper-footer"><span>MAPLE LEAF EDU-TRAVEL</span><span>STUDY TOUR PROPOSAL · {page}</span></div>}
function Cover({title,subtitle,destination,days,nights,image}:{title:string,subtitle:string,destination:string,days:number,nights:number,image:string}) {return <div className="cover-page">{image&&<img src={image} className="cover-image"/>}<div className="cover-shade" data-edit-target="cover-image" tabIndex={0} role="button" aria-label="点击编辑封面图片"/><div className="cover-top"><div className="cover-logo"><BrandLogo variant="cover"/></div><span>STUDY TOUR PROPOSAL</span></div><div className="cover-middle"><div className="cover-rule"/><div className="cover-kicker">PROGRAMME PROPOSAL</div><h1 data-edit-target="cover-title" tabIndex={0} role="button" aria-label="点击编辑项目名称">{title}</h1>{subtitle&&<p data-edit-target="cover-subtitle" tabIndex={0} role="button" aria-label="点击编辑封面副标题">{subtitle}</p>}</div><div className="cover-bottom"><div><span>DESTINATIONS</span><strong>{destination}</strong></div><div><span>DURATION</span><strong>{days} DAYS<br/>{nights} NIGHTS</strong></div></div></div>}
function Overview({headline,summary,destination,audience,days,nights,learningIntent,image,featureValue,featureLabel,documentPage=2}:{documentPage?:number;headline:string,summary:string,destination:string,audience:string,days:number,nights:number,learningIntent:string,image:string,featureValue:string,featureLabel:string}) {return <div className="paper-inner overview-page"><div className="doc-masthead"><BrandLogo/></div><div className="doc-kicker">01 / THE PROGRAMME</div><h1 data-edit-target="overview-headline" tabIndex={0} role="button" aria-label="点击编辑概览页标题">{headline}</h1><p data-edit-target="overview-summary" className="overview-lead" tabIndex={0} role="button" aria-label="点击编辑项目简介">{summary}</p>{image&&<div className="overview-photo" data-edit-target="overview-image" tabIndex={0} role="button" aria-label="点击编辑概览图片"><img src={image}/><span>{destination}</span></div>}<div className="overview-metrics"><div><b>{String(days).padStart(2,'0')}</b><span>DAYS OF DISCOVERY</span></div><div><b>{String(nights).padStart(2,'0')}</b><span>NIGHTS</span></div>{(featureValue||featureLabel)&&<div><b>{featureValue}</b><span>{featureLabel}</span></div>}</div><div className="overview-bottom"><div><span className="doc-kicker">AT A GLANCE</span><p>{destination}<br/>{days} days · {nights} nights<br/>For {audience}</p></div><div><span className="doc-kicker">LEARNING INTENT</span><p>{learningIntent}</p></div></div><PaperFooter page={String(documentPage).padStart(2,'0')}/></div>}
function Highlights({highlights,documentPage=3}:{highlights:Highlight[];documentPage?:number}) {return <div className="paper-inner highlights-page"><div className="doc-masthead"><BrandLogo/></div><div className="doc-kicker">02 / PROGRAMME HIGHLIGHTS</div><h1>Programme Highlights</h1><div className="highlight-grid">{highlights.map(h=><article className={h.image?'':'without-photo'} key={h.num}>{h.image&&<div className="highlight-photo"><img src={h.image} alt=""/><span>{h.num}</span></div>}<div className="highlight-body"><span className="highlight-number">{h.num}</span><h2>{h.title}</h2><p>{h.text}</p></div></article>)}</div><PaperFooter page={String(documentPage).padStart(2,'0')}/></div>}
function ProgramItinerary({days,destination,showDates,dateFor,nights,offset=0,totalDays=days.length,documentPage=4}:{days:Day[],destination:string,showDates:boolean,dateFor:(day:Day,index:number)=>string,nights:number,offset?:number,totalDays?:number,documentPage?:number}) {return <div className="program-page"><div className="program-top"><div className="doc-masthead"><BrandLogo/></div><span>{totalDays} DAYS / {nights} NIGHTS</span></div><div className="program-heading"><div><div className="doc-kicker">03 / AT A GLANCE</div><h1>Program Itinerary</h1></div><p>{destination}</p></div><div className={'program-table '+(showDates?'':'without-date')}><div className="program-row program-header"><span>DAY</span>{showDates&&<span>DATE</span>}<span>BREAKFAST</span><span>MORNING</span><span>LUNCH</span><span>AFTERNOON</span><span>DINNER</span><span>EVENING</span></div>{days.map((day,index)=>{const dayIndex=offset+index;return <div className="program-row" key={index}><span className="day-cell">{String(dayIndex+1).padStart(2,'0')}</span>{showDates&&<span className="pending-cell">{dateFor(day,dayIndex)||'—'}</span>}<span>{day.breakfast||'—'}</span><span data-edit-target={`itinerary:${dayIndex}:morning`} tabIndex={0}>{day.city&&<small className="program-city">{day.city}</small>}{day.morning}</span><span>{day.lunch||'—'}</span><span data-edit-target={`itinerary:${dayIndex}:afternoon`} tabIndex={0}>{day.afternoon}</span><span>{day.dinner||'—'}</span><span data-edit-target={`itinerary:${dayIndex}:evening`} tabIndex={0}>{day.evening}</span></div>})}</div><div className="program-footer">MAPLE LEAF EDU-TRAVEL <span>PROGRAM ITINERARY · {String(documentPage).padStart(2,'0')}</span></div></div>}

createRoot(document.getElementById('root')!).render(<App/>);
