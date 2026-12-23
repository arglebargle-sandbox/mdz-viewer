const $=s=>document.querySelector(s);
const actions={
  back:'#back',forward:'#forward',reload:'#reload',close_search:'#dismiss',
  inspect_image:'article img[role=button]',inspect_diagram:'article .diagram button[aria-label="Expand diagram"]',
  inspect_table:'article .table-tools button',zoom_in:'#in',zoom_out:'#out',fit:'#reset',close:'#done'
};
const modalActions=['zoom_in','zoom_out','fit','close'];
const indexSchema={type:'integer',minimum:1,maximum:100,description:'One-based index, default 1.'};

export async function register(ui,controller) {
  const {signal}=controller;
  const {state}=ui;
  let busy=false;
  async function waitFor(test) {
    for(let i=0;i<250;i++) {
      if(signal.aborted) break;
      if(test()) return;
      await new Promise(resolve=>setTimeout(resolve,20));
    }
    throw Error('Operation interrupted');
  }
  // A navigation replaces the article contents. Reload also briefly clears them.
  async function navigate(control) {
    const old=$('article').firstChild;
    control.click();
    await waitFor(()=>!$('#status').hidden && $('#status').classList.contains('error') ||
      state().ready && $('article').firstChild!==old);
    if(!state().ready) return {error:'Navigation failed'};
    return state();
  }
  async function action({action,index=1}) {
    if(typeof action!=='string' || !Object.hasOwn(actions,action) || !Number.isInteger(index) || index<1 || index>100)
      return {error:'Invalid action or index'};
    if($('#inspect').open!==modalActions.includes(action)) return {error:'Wrong dialog state'};
    const el=document.querySelectorAll(actions[action])[index-1];
    if(!el || el.disabled || el.closest('[hidden]') || !el.getClientRects().length)
      return {error:'Control unavailable'};
    if(['back','forward','reload'].includes(action)) return navigate(el);
    el.click();
    return state();
  }
  async function search({query,result}) {
    if(typeof query!=='string' || !query.trim() || query.length>128 ||
      (result!==undefined && (!Number.isInteger(result) || result<1 || result>100)))
      return {error:'Provide 1–128 characters and an optional result number from 1 to 100'};
    if($('#inspect').open) return {error:'Close the inspection dialog first'};
    if($('#search').hidden) $('#find').click();
    const field=$('#query');
    field.value=query;
    field.dispatchEvent(new Event('input',{bubbles:true}));
    await waitFor(()=>$('#search').hidden || field.value!==query || /^(Showing |\d+ result)/.test($('#summary').textContent));
    if($('#search').hidden || field.value!==query) return {error:'Search interrupted'};
    const {matches,more}=state();
    if(result===undefined) return state();
    const button=document.querySelectorAll('#results button:not(.more)')[result-1];
    if(!button) return {error:'Result unavailable',matches,more};
    return {...await navigate(button),found:matches,moreAvailable:more};
  }
  function tool(name,description,properties,required,execute) {
    return {name,description,
      inputSchema:{type:'object',additionalProperties:false,properties,required},
      annotations:{debugging:true,readOnlyHint:execute===state,untrustedContentHint:true,consequentialHint:false},
      async execute(input={}) {
        if(signal.aborted || (!state().ready && execute!==state)) return {error:'Viewer unavailable'};
        if(!input || typeof input!=='object' || Array.isArray(input) ||
          Object.keys(input).some(k=>!Object.hasOwn(properties,k)) ||
          required.some(k=>!Object.hasOwn(input,k))) return {error:'Invalid arguments'};
        if(busy) return {error:'Another test is running'};
        busy=true;
        ui.called();
        try {return await execute(input);}
        catch {return {error:'Operation interrupted or timed out'};}
        finally {busy=false;}
      }
    };
  }
  const registrations=new AbortController();
  signal.addEventListener('abort',()=>registrations.abort(),{once:true});
  try {
    const api=document.modelContext || navigator.modelContext || window.toolManager;
    if(!api?.registerTool) return ui.report('WebMCP unavailable');
    const tools=[
      tool('mdz_dev_state','Read active MDZ development page, history, focus, inspection and scroll diagnostics.',{},[],state),
      tool('mdz_dev_search','Search the current development archive. Optionally open a numbered match. Returns counts, not snippets.',
        {query:{type:'string',minLength:1,maxLength:128},result:indexSchema},['query'],search),
      tool('mdz_dev_action','Operate a local viewer control. Use index for the Nth image, diagram or table.',
        {action:{type:'string',enum:Object.keys(actions)},index:indexSchema},['action'],action)
    ];
    for(const descriptor of tools) await api.registerTool(descriptor,{signal:registrations.signal});
    ui.report('WebMCP registered · '+tools.length);
  } catch(e) {
    ui.report('WebMCP blocked · '+e.name);
    registrations.abort();
  }
}
