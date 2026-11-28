// Shared, pure model: the keys are the existing EVLT routes and dashboard sections.
(function(scope){
const modules=['dashboard','clock','calendar','clockLogs','memberVisits','incidents','competency','volunteers','actions','maintenance','events','eurotunnel','suppliers','enquiries','documents','notes','gallery','archives','notifications','help'];
const widgets=['alerts','myDay','runningTrains','dailyChecks','stats','volunteerHours','railwayLayout','trackWalk','testRun','outstandingTasks','upcomingEvents'];
const simpleModules=['dashboard','calendar','volunteers','documents','actions','maintenance'];
const simpleWidgets=['alerts','myDay','dailyChecks','trackWalk','testRun','outstandingTasks','upcomingEvents'];
function preset(mode){return {version:1,mode,modules:Object.fromEntries(modules.map(k=>[k,mode==='full'||simpleModules.includes(k)])),widgets:Object.fromEntries(widgets.map(k=>[k,mode==='full'||simpleWidgets.includes(k)]))};}
function valid(c){return c?.version===1&&['simple','full','custom'].includes(c.mode)&&[modules,widgets].every((keys,i)=>keys.every(k=>typeof c[i?'widgets':'modules']?.[k]==='boolean'))&&c.modules.dashboard===true&&(!c.order||(Array.isArray(c.order)&&c.order.length===7&&new Set(c.order).size===7&&c.order.every(k=>widgets.slice(0,7).includes(k))));}
function normal(c){return valid(c)?JSON.parse(JSON.stringify(c)):preset('full');}
function validate(c){if(!valid(c))throw new Error('Invalid dashboard configuration');if(c.mode!=='custom'&&[modules,widgets].some((keys,i)=>keys.some(k=>c[i?'widgets':'modules'][k]!==preset(c.mode)[i?'widgets':'modules'][k])))throw new Error('Preset does not match its settings');return normal(c);}
scope.EVLTDashboardModel={modules,widgets,preset,normal,validate};
})(globalThis);
