-- Handheld interface. All measurements are in the actual script window's pixels.
local C=TabTabCore
local S={temp="C",press="kPa",group=3,pins={},cols={},specs={},nextId=1,
    selected="r21",more=false,onlyPins=false,spaced=false}
local UI={mode="table",top=1,prop=8,col=1,scroll=0,message="",input="",inputCol=1}
local entries,visible={},{}
local W,H=318,212
local hitboxes={}
local colors={red={185,52,36},ink={34,40,49},muted={100,110,122},
    line={222,225,228},pale={247,248,250},rose={253,235,232},amber={255,241,196},
    white={255,255,255},green={34,116,86}}
local function invalidate() platform.window:invalidate() end
local function changed()
    if document and document.markChanged then document.markChanged() end
end
local function notify(s) UI.message=s; invalidate() end
local function current()
    for _,r in ipairs(entries) do if r.id==S.selected then return r end end
    return TabTabData[21]
end
local function rebuild()
    entries={}
    for _,r in ipairs(TabTabData) do entries[#entries+1]=r end
    for _,spec in ipairs(S.specs) do
        local row=C.solveNative(spec.col,spec.value,spec.id)
        if row and row.computed then entries[#entries+1]=row end
    end
    table.sort(entries,function(a,b)
        if a.cells[1].v==b.cells[1].v then return a.id<b.id end
        return a.cells[1].v<b.cells[1].v
    end)
    visible={}
    for _,r in ipairs(entries) do
        if not S.onlyPins or S.pins[r.id] then visible[#visible+1]=r end
    end
end
rebuild()
local function selectedIndex(list)
    for i,r in ipairs(list) do if r.id==S.selected then return i end end
    return 1
end
local function capacity() return math.max(1,math.floor((H-112)/18)) end
local function reveal()
    local i=selectedIndex(visible)
    if i<UI.top then UI.top=i end
    if i>=UI.top+capacity() then UI.top=i-capacity()+1 end
    UI.top=math.max(1,math.min(UI.top,math.max(1,#visible-capacity()+1)))
end
local function groupFor(c)
    if c<=2 then return S.group end
    for i,g in ipairs(C.groups) do for _,col in ipairs(g.cols) do if col==c then return i end end end
    return 1
end
local function choose(row)
    S.selected=row.id; reveal()
end
local function moveRow(delta)
    if #visible==0 then return end
    choose(visible[math.max(1,math.min(#visible,selectedIndex(visible)+delta))])
end
local function pin()
    local row=current()
    S.pins[row.id]=not S.pins[row.id] or nil
    rebuild()
    if S.onlyPins and not S.pins[S.selected] and #visible>0 then choose(visible[1]) end
    reveal(); changed()
end
local function pinsCount()
    local n=0; for _,v in pairs(S.pins) do if v then n=n+1 end end; return n
end
local function setGroup(n)
    S.group=(n-1)%4+1; UI.col=1; UI.message=""; changed()
end
local function tempUnits()
    S.temp=S.temp=="C" and "K" or "C"; changed(); UI.message="Temperature: "..C.unit(1,S.temp,S.press)
end
local function pressUnits()
    S.press=({kPa="MPa",MPa="bar",bar="kPa"})[S.press]; changed(); UI.message="Pressure: "..S.press
end
local function activeCol()
    if UI.mode=="detail" or UI.mode=="work" then return UI.prop end
    return C.groups[S.group].cols[UI.col] or 1
end
local function highlight()
    local c=activeCol(); S.cols[tostring(c)]=not S.cols[tostring(c)] or nil; changed()
end
local function openInput(mode,seed)
    local c=activeCol()
    UI.previous=UI.mode; UI.mode=mode; UI.input=seed or ""; UI.inputCol=c
    -- A table starts lookup on temperature; detail starts on the inspected property.
    if UI.previous~="detail" then UI.inputCol=1 end
    UI.message=""
end
local function openSnippet()
    UI.mode="snippet"; UI.scroll=1; UI.message=""
end
local function openWork()
    UI.prop=activeCol()
    if UI.prop==1 or UI.prop==2 then UI.prop=C.groups[S.group].cols[3] end
    UI.mode="work"; UI.scroll=0; UI.message=""
end
local function removeComputed()
    local row=current()
    if not row.computed then notify("Source rows cannot be removed."); return end
    for i,spec in ipairs(S.specs) do if spec.id==row.id then table.remove(S.specs,i); break end end
    S.pins[row.id]=nil; S.selected="r"..row.after
    rebuild(); reveal(); changed(); UI.mode="table"; UI.message="Calculated row removed."
end
local function copyRows()
    local lines={"TABLE A-4: Saturated water - temperature table"}
    local header={}
    for c=1,13 do header[#header+1]=C.keys[c].." ["..C.unit(c,S.temp,S.press).."]" end
    lines[#lines+1]=table.concat(header,"\t")
    local list={}
    for _,row in ipairs(entries) do if S.pins[row.id] then list[#list+1]=row end end
    if #list==0 then list={current()} end
    for _,row in ipairs(list) do
        local cells={}
        for c=1,13 do cells[#cells+1]=C.display(row,c,S.temp,S.press,S.more) end
        lines[#lines+1]=table.concat(cells,"\t")..(row.computed and "\t[interpolated]" or "")
    end
    clipboard.addText(table.concat(lines,"\n")); notify("Copied "..#list.." row(s) as text.")
end
local function storeRow()
    local row=current()
    local names={}
    -- Explicit export only, to the current problem's named variables.
    for c=1,13 do
        local name="tt_"..C.keys[c]:lower()
        local ok,err=pcall(var.store,name,C.displayNumber(c,row.cells[c].v,S.temp,S.press))
        if not ok or (err and err~=0) then notify("Could not store "..name); return end
        names[#names+1]=name
    end
    var.store("tt_tunit",S.temp); var.store("tt_punit",S.press)
    notify("Stored tt_t, tt_p, tt_vf ... tt_sg")
end
local function submit()
    if UI.mode=="jump" then
        local row,diff=C.nearest(UI.inputCol,UI.input,S.temp,S.press)
        if not row then notify("Enter a finite number."); return end
        S.onlyPins=false; rebuild(); S.group=groupFor(UI.inputCol); choose(row)
        UI.mode="table"; UI.message=diff<1e-10 and "Exact textbook value." or "Nearest textbook row."
    elseif UI.mode=="solve" then
        local row,err=C.solve(UI.inputCol,UI.input,S.temp,S.press,"i"..S.nextId)
        if not row then notify(err); return end
        if row.computed then
            if #S.specs>=200 then notify("200 calculated rows; remove a row first."); return end
            S.specs[#S.specs+1]={id=row.id,col=row.known,value=row.nativeInput}
            S.nextId=S.nextId+1; S.pins[row.id]=true; changed()
        end
        S.onlyPins=false; S.group=groupFor(UI.inputCol); rebuild(); choose(row)
        UI.mode="table"; UI.message=row.computed and "Solved + pinned. W: worked equation" or "Exact source row; no estimate needed."
    end
end
local function rgb(gc,color) gc:setColorRGB(unpack(colors[color] or color)) end
local function rect(gc,x,y,w,h,color)
    rgb(gc,color); gc:fillRect(math.floor(x),math.floor(y),math.max(0,math.floor(w)),math.max(0,math.floor(h)))
end
local function text(gc,s,x,y,size,color,bold,width,align)
    gc:setFont("sansserif",bold and "b" or "r",size or 8)
    rgb(gc,color or "ink"); s=tostring(s)
    if width then
        while #s>0 and gc:getStringWidth(s)>width do s=s:sub(1,-2) end
        if align=="right" then x=x+width-gc:getStringWidth(s)
        elseif align=="center" then x=x+(width-gc:getStringWidth(s))/2 end
    end
    gc:drawString(s,math.floor(x),math.floor(y),"top")
end
local function line(gc,x,y,x2,y2,color)
    rgb(gc,color or "line"); gc:drawLine(math.floor(x),math.floor(y),math.floor(x2),math.floor(y2))
end
local function hit(x,y,w,h,fn) hitboxes[#hitboxes+1]={x=x,y=y,w=w,h=h,fn=fn} end
local function header(gc,subtitle)
    rect(gc,0,0,W,27,"red")
    text(gc,"TABLE A-4",8,4,11,"white",true)
    text(gc,"Tabs",W-61,5,10,"white",true)
    text(gc,subtitle or "Saturated water",8,31,8,"muted",false,W-74)
    text(gc,S.temp.." / "..S.press,W-72,31,7,"red",true,65,"right")
end
local function footer(gc,message)
    rect(gc,0,H-16,W,16,"ink")
    text(gc,message or UI.message,5,H-14,7,"white",false,W-10)
end
local function tabs(gc)
    for i,g in ipairs(C.groups) do
        local x=(i-1)*W/4
        rect(gc,x,46,W/4,18,S.group==i and "red" or "pale")
        text(gc,g.name,x+1,48,8,S.group==i and "white" or "muted",S.group==i,W/4-2,"center")
        hit(x,46,W/4,18,function() setGroup(i) end)
    end
end
local function columns()
    local result={}
    for _,c in ipairs(C.groups[S.group].cols) do result[#result+1]=c end
    if UI.mode=="snippet" then
        local selected={}
        for _,c in ipairs(result) do if c<=2 or S.cols[tostring(c)] then selected[#selected+1]=c end end
        if #selected>2 then return selected end
    end
    return result
end
local function colLayout(cols)
    local layout={}; local x=12
    for _,c in ipairs(cols) do
        local width=c==1 and 40 or c==2 and 63 or (W-117)/(#cols-2)
        layout[#layout+1]={c=c,x=x,w=width}; x=x+width
    end
    return layout
end
local function tableHeader(gc,layout)
    rect(gc,0,65,W,24,"pale")
    for j,cell in ipairs(layout) do
        local c=cell.c
        if S.cols[tostring(c)] then rect(gc,cell.x,65,cell.w,24,"rose") end
        text(gc,C.keys[c],cell.x+3,65,8,"ink",true,cell.w-6,"right")
        local unit=C.unit(c,S.temp,S.press)
        text(gc,unit,cell.x+3,77,6,"muted",false,cell.w-6,"right")
        if UI.col==j and UI.mode=="table" then rect(gc,cell.x,87,cell.w,2,"red") end
        hit(cell.x,65,cell.w,24,function() UI.col=j; UI.prop=c; highlight() end)
    end
end
local function drawRow(gc,row,y,layout,selected,snippet)
    rect(gc,0,y,W,18,selected and "amber" or (y%36==0 and "pale" or "white"))
    if S.pins[row.id] then text(gc,"*",2,y+1,9,"red",true) end
    if row.computed then rect(gc,0,y,2,18,"red") end
    for _,cell in ipairs(layout) do
        if S.cols[tostring(cell.c)] then rect(gc,cell.x,y,cell.w,18,selected and "amber" or "rose") end
        text(gc,C.display(row,cell.c,S.temp,S.press,S.more),cell.x+2,y+3,8,"ink",selected,cell.w-5,"right")
        if snippet and S.cols[tostring(cell.c)] then
            rgb(gc,"red"); gc:drawArc(cell.x+1,y+1,cell.w-3,15,0,360)
        end
        line(gc,cell.x+cell.w,y,cell.x+cell.w,y+18)
    end
    line(gc,0,y+18,W,y+18)
    hit(0,y,W,18,function()
        if S.selected==row.id then pin() else choose(row) end
    end)
end
local function drawTable(gc,snippet)
    local count=pinsCount()
    header(gc,snippet and ("Snippet / "..count.." pinned / "..(S.spaced and "spaced" or "compact"))
        or ("Saturated water / "..(S.onlyPins and "pinned only" or "76 source rows").." / "..count.." pinned"))
    tabs(gc)
    local layout=colLayout(columns()); tableHeader(gc,layout)
    local list,top=visible,UI.top
    if snippet then
        list={}
        for _,r in ipairs(entries) do if S.pins[r.id] then list[#list+1]=r end end
        if #list==0 then list={current()} end
        top=math.max(1,UI.scroll)
    else reveal(); top=UI.top end
    local y=90; local rowHeight=snippet and S.spaced and 36 or 18
    local maxRows=math.max(1,math.floor((H-112)/rowHeight))
    for i=top,math.min(#list,top+maxRows-1) do
        drawRow(gc,list[i],y,layout,not snippet and list[i].id==S.selected,snippet)
        y=y+rowHeight
    end
    if #list==0 then text(gc,"No pinned rows. F: show all rows",12,108,9,"muted") end
    -- A small progress rail makes position visible without shrinking the columns.
    if #list>maxRows then
        local rail=H-111
        rect(gc,W-3,90,3,rail,"line")
        rect(gc,W-3,90+((top-1)/#list)*rail,3,math.max(5,(maxRows/#list)*rail),"red")
    end
    local pos=not snippet and selectedIndex(list) or top
    text(gc,(#list==0 and "0" or pos).." / "..#list..(current().computed and "  INTERPOLATED" or ""),5,H-30,7,"muted",false,W-10)
    footer(gc,UI.message~="" and UI.message or (snippet and "L/R page  C copy  Space gaps  Esc back" or "J jump  I solve  P pin  Enter inspect  H help"))
end
local function drawDetail(gc)
    local row=current()
    header(gc,(row.computed and "Interpolated" or "Textbook").." / T = "..C.display(row,1,S.temp,S.press).." "..C.unit(1,S.temp,S.press))
    local rowHeight=20
    local count=math.max(1,math.floor((H-66)/rowHeight))
    local top=math.max(1,math.min(UI.prop-math.floor(count/2),14-count))
    local y=49
    for c=top,math.min(13,top+count-1) do
        rect(gc,0,y,W,rowHeight,c==UI.prop and "amber" or (c%2==0 and "pale" or "white"))
        text(gc,C.keys[c],7,y+3,9,"red",true,30)
        text(gc,C.display(row,c,S.temp,S.press,S.more),42,y+3,9,"ink",c==UI.prop,W-145,"right")
        text(gc,C.unit(c,S.temp,S.press),W-94,y+5,7,"muted",false,91,"right")
        hit(0,y,W,rowHeight,function() UI.prop=c end)
        y=y+rowHeight
    end
    footer(gc,UI.message~="" and UI.message or "Up/down property  W equation  D digits  Esc back")
end
local function drawInput(gc)
    local solve=UI.mode=="solve"
    header(gc,solve and "Interpolation solver" or "Jump to nearest source value")
    rect(gc,7,53,W-14,31,"pale")
    text(gc,"<  "..C.names[UI.inputCol].."  >",12,55,9,"ink",true,W-24,"center")
    text(gc,C.keys[UI.inputCol].." / "..C.unit(UI.inputCol,S.temp,S.press),12,70,7,"muted",false,W-24,"center")
    hit(7,53,40,31,function() UI.inputCol=(UI.inputCol-2)%13+1 end)
    hit(W-47,53,40,31,function() UI.inputCol=UI.inputCol%13+1 end)
    rect(gc,7,92,W-14,30,"white"); rgb(gc,"red"); gc:drawRect(7,92,W-15,30)
    text(gc,UI.input=="" and "Type a value..." or UI.input.."|",14,97,12,UI.input=="" and "muted" or "ink",false,W-28)
    local lo,hi=C.range(UI.inputCol,S.temp,S.press)
    text(gc,"Range: "..string.format("%.8g",lo).." to "..string.format("%.8g",hi),10,130,8,"muted",false,W-20)
    local row,err
    if UI.input~="" then
        if solve then row,err=C.solve(UI.inputCol,UI.input,S.temp,S.press)
        else row=C.nearest(UI.inputCol,UI.input,S.temp,S.press) end
        if row then
            text(gc,(solve and "Result: " or "Nearest: ").."T = "..C.display(row,1,S.temp,S.press).." "..C.unit(1,S.temp,S.press),10,148,9,"green",true,W-20)
            text(gc,"P = "..C.display(row,2,S.temp,S.press).." "..S.press,10,164,8,"muted",false,W-20)
        elseif err then text(gc,err,10,149,8,"red",false,W-20) end
    end
    footer(gc,UI.message~="" and UI.message or "L/R property  Enter confirm  Esc cancel")
end
local function drawWork(gc)
    local row=current()
    header(gc,"Worked interpolation / "..C.keys[UI.prop])
    local lines=C.work(row,UI.prop,S.temp,S.press)
    local y=51
    for i=1+UI.scroll,#lines do
        if y>H-32 then break end
        text(gc,lines[i],8,y,i==7 and 10 or 8,i==7 and "red" or "ink",i==7,W-16)
        y=y+18
    end
    footer(gc,"L/R property  Up/down scroll  Esc back")
end
local helpPages={
    {"BROWSE", "Up / Down: select source or solved row", "Left / Right: volume, u, h, s pages", "Tab: focus next column; C: highlight", "Enter: inspect every property in a row", "P: pin row; F: show only pinned rows", "J: jump to any property; I: interpolate", "U: Celsius / Kelvin; B: kPa / MPa / bar"},
    {"CALCULATE + EXPORT", "I: choose known property with Left/Right", "Type its value, then Enter to solve", "W: inspect the interpolation equation", "D: extra digits; X: remove solved row", "S: pinned snippet; C: copy in snippet", "Space: toggle blank gaps in snippet", "V: store row in tt_t, tt_p, tt_vf ..."},
    {"ABOUT TABLE A-4", "76 rows / 0.01 to 373.95 deg C", "Source: the project's SI property tables", "f = saturated liquid; g = saturated vapor", "fg = difference during evaporation", "Calculated rows are linear estimates", "Ctrl+S saves pins, units, and solved rows", "Left/Right changes help page; Esc exits"}
}
local function drawHelp(gc)
    local page=helpPages[UI.helpPage or 1]
    header(gc,"Controls / "..(UI.helpPage or 1).." of 3")
    local y=50
    for i,s in ipairs(page) do
        text(gc,s,7,y,i==1 and 9 or 8,i==1 and "red" or "ink",i==1,W-14)
        y=y+17
    end
    footer(gc,"Left/Right: help pages   Esc: table")
end
function on.paint(gc)
    W=platform.window:width(); H=platform.window:height(); hitboxes={}
    rect(gc,0,0,W,H,"white")
    if W<240 or H<170 then
        text(gc,"Tabs A-4",7,6,11,"red",true)
        text(gc,"Use a full-size document page.",7,32,8,"ink")
        return
    end
    if UI.mode=="jump" or UI.mode=="solve" then drawInput(gc)
    elseif UI.mode=="detail" then drawDetail(gc)
    elseif UI.mode=="work" then drawWork(gc)
    elseif UI.mode=="help" then drawHelp(gc)
    else drawTable(gc,UI.mode=="snippet") end
end
function on.resize(w,h) W=w; H=h; reveal(); invalidate() end
function on.arrowKey(key)
    UI.message=""
    if UI.mode=="jump" or UI.mode=="solve" then
        if key=="left" or key=="down" then UI.inputCol=(UI.inputCol-2)%13+1
        else UI.inputCol=UI.inputCol%13+1 end
    elseif UI.mode=="help" then
        UI.helpPage=((UI.helpPage or 1)+(key=="left" and -2 or 0))%3+1
    elseif UI.mode=="detail" then
        if key=="up" then UI.prop=math.max(1,UI.prop-1)
        elseif key=="down" then UI.prop=math.min(13,UI.prop+1)
        else moveRow(key=="left" and -1 or 1) end
    elseif UI.mode=="work" then
        if key=="left" or key=="right" then UI.prop=(UI.prop+(key=="left" and -2 or 0))%13+1
        else UI.scroll=math.max(0,math.min(4,UI.scroll+(key=="up" and -1 or 1))) end
    elseif UI.mode=="snippet" then
        if key=="left" or key=="right" then setGroup(S.group+(key=="left" and -1 or 1))
        else UI.scroll=math.max(1,math.min(math.max(1,pinsCount()),UI.scroll+(key=="up" and -1 or 1))) end
    elseif key=="up" then moveRow(-1)
    elseif key=="down" then moveRow(1)
    else setGroup(S.group+(key=="left" and -1 or 1)) end
    invalidate()
end
function on.enterKey()
    UI.message=""
    if UI.mode=="jump" or UI.mode=="solve" then submit()
    elseif UI.mode=="table" then UI.prop=activeCol(); UI.mode="detail"
    elseif UI.mode=="detail" then openWork()
    else UI.mode="table" end
    invalidate()
end
on.returnKey=on.enterKey
function on.escapeKey() UI.mode="table"; UI.message=""; invalidate() end
function on.tabKey()
    if UI.mode=="jump" or UI.mode=="solve" then UI.inputCol=UI.inputCol%13+1
    else UI.col=UI.col%#C.groups[S.group].cols+1; UI.prop=activeCol() end
    invalidate()
end
function on.backtabKey()
    UI.col=(UI.col-2)%#C.groups[S.group].cols+1; invalidate()
end
function on.backspaceKey()
    if UI.mode=="jump" or UI.mode=="solve" then UI.input=UI.input:sub(1,-2); UI.message=""
    else removeComputed() end
    invalidate()
end
function on.charIn(char)
    if UI.mode=="jump" or UI.mode=="solve" then
        char=char:gsub("−","-")
        if char:match("^[%d%.%,eE%+%-]+$") and #UI.input+#char<=32 then UI.input=UI.input..char end
        UI.message=""; invalidate(); return
    end
    local key=char:lower(); UI.message=""
    if key=="j" then openInput("jump")
    elseif key=="i" then openInput("solve")
    elseif key=="p" then pin()
    elseif key=="c" then if UI.mode=="snippet" then copyRows() else highlight() end
    elseif key=="f" then
        S.onlyPins=not S.onlyPins; rebuild(); if #visible>0 then choose(visible[1]) end; reveal()
    elseif key=="u" then tempUnits()
    elseif key=="b" then pressUnits()
    elseif key=="s" then openSnippet()
    elseif key=="w" then openWork()
    elseif key=="d" then S.more=not S.more; UI.message=S.more and "Extra digits enabled." or "Textbook precision."; changed()
    elseif key=="x" then removeComputed()
    elseif key=="h" or key=="?" then UI.mode="help"; UI.helpPage=1
    elseif key=="v" then storeRow()
    elseif key==" " and UI.mode=="snippet" then S.spaced=not S.spaced; changed()
    elseif key=="+" then moveRow(capacity())
    elseif key=="-" then moveRow(-capacity())
    elseif char:match("^%d$") then openInput("jump",char) end
    invalidate()
end
function on.mouseDown(x,y)
    for _,b in ipairs(hitboxes) do
        if x>=b.x and x<b.x+b.w and y>=b.y and y<b.y+b.h then b.fn(); invalidate(); return end
    end
end
function on.copy() copyRows() end
function on.paste()
    if UI.mode=="jump" or UI.mode=="solve" then
        local s=clipboard.getText()
        if s and C.parse(s) and #s<=32 then UI.input=s; invalidate() end
    end
end
function on.help() UI.mode="help"; UI.helpPage=1; invalidate() end
function on.save()
    return {version=1,temp=S.temp,press=S.press,group=S.group,pins=S.pins,cols=S.cols,
        specs=S.specs,nextId=S.nextId,selected=S.selected,more=S.more,spaced=S.spaced}
end
function on.restore(saved)
    if type(saved)~="table" or saved.version~=1 then return end
    if saved.temp=="C" or saved.temp=="K" then S.temp=saved.temp end
    if saved.press=="kPa" or saved.press=="MPa" or saved.press=="bar" then S.press=saved.press end
    if type(saved.group)=="number" and saved.group>=1 and saved.group<=4 then S.group=math.floor(saved.group) end
    for _,field in ipairs({"pins","cols"}) do
        if type(saved[field])=="table" then
            S[field]={}
            for key,value in pairs(saved[field]) do if type(key)=="string" and value==true then S[field][key]=true end end
        end
    end
    S.specs={}; S.nextId=1
    if type(saved.specs)=="table" then
        for _,spec in ipairs(saved.specs) do
            if #S.specs>=200 then break end
            if type(spec)=="table" and type(spec.id)=="string" and spec.id:match("^i%d+$")
                and type(spec.col)=="number" and spec.col%1==0 and spec.col>=1 and spec.col<=13 and C.finite(spec.value) then
                S.specs[#S.specs+1]={id=spec.id,col=spec.col,value=spec.value}
                S.nextId=math.max(S.nextId,(tonumber(spec.id:sub(2)) or 0)+1)
            end
        end
    end
    if type(saved.selected)=="string" then S.selected=saved.selected end
    S.more=saved.more==true; S.spaced=saved.spaced==true; rebuild(); reveal()
end
toolpalette.register({
    {"Navigate",{"Jump to property (J)",function() openInput("jump"); invalidate() end},
        {"Interpolate (I)",function() openInput("solve"); invalidate() end},
        {"Inspect row",function() UI.mode="detail"; invalidate() end},
        {"Controls (H)",on.help}},
    {"Selection",{"Pin/unpin row (P)",function() pin(); invalidate() end},
        {"Highlight column (C)",function() highlight(); invalidate() end},
        {"Snippet preview (S)",function() openSnippet(); invalidate() end},
        {"Copy rows as text",copyRows},
        {"Store row in tt_ variables",storeRow}},
    {"Display",{"Celsius / Kelvin (U)",function() tempUnits(); invalidate() end},
        {"Pressure units (B)",function() pressUnits(); invalidate() end},
        {"Extra digits (D)",function() S.more=not S.more; changed(); invalidate() end},
        {"Worked equation (W)",function() openWork(); invalidate() end}}
})
toolpalette.enableCopy(true)
toolpalette.enablePaste(true)
