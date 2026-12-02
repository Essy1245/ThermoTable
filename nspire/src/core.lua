-- Data and mathematics are independent of TI's graphics and event APIs.
TabTabCore = {}
local M = TabTabCore
M.keys = {"T","P","vf","vg","uf","ufg","ug","hf","hfg","hg","sf","sfg","sg"}
M.names = {"Temperature","Saturation pressure","Liquid volume","Vapor volume",
    "Liquid internal energy","Evap. internal energy","Vapor internal energy",
    "Liquid enthalpy","Evaporation enthalpy","Vapor enthalpy",
    "Liquid entropy","Evaporation entropy","Vapor entropy"}
M.groups = {
    {name="Volume", cols={1,2,3,4}, unit="m^3/kg"},
    {name="Energy", cols={1,2,5,6,7}, unit="kJ/kg"},
    {name="Enthalpy", cols={1,2,8,9,10}, unit="kJ/kg"},
    {name="Entropy", cols={1,2,11,12,13}, unit="kJ/(kg K)"}
}
local powers = {kPa=0, MPa=3, bar=2}
function M.finite(x) return type(x)=="number" and x==x and x~=math.huge and x~=-math.huge end
function M.parse(s)
    if type(s)~="string" then return nil end
    local n=tonumber((s:gsub(",", ""):gsub("−", "-")))
    if M.finite(n) then return n end
end
function M.decimals(s)
    return #(s:gsub(",", ""):match("%.(%d+)$") or "")
end
function M.fixed(n,d)
    d=math.min(12,math.max(0,d))
    -- Lua printf rounds exact ties to even; JS toFixed rounds them away from
    -- zero. Inspect the exact binary fraction so 2.675 still becomes 2.67.
    local exact=string.format("%.80f",math.abs(n))
    local fraction=exact:match("%.(%d+)$") or ""
    if fraction:sub(d+1,d+1)=="5" and fraction:sub(d+2):match("^0*$") then
        local rounded=(math.floor(math.abs(n)*10^d)+1)/10^d
        n=n<0 and -rounded or rounded
    end
    local s=string.format("%."..d.."f",n)
    if tonumber(s)==0 then s=s:gsub("^-", "") end
    return s
end
local function commas(s)
    local sign,whole,fraction=s:match("^(%-?)(%d+)(.*)$")
    if not whole then return s end
    local reversed=whole:reverse():gsub("(%d%d%d)", "%1,"):reverse():gsub("^,", "")
    return sign..reversed..fraction
end
function M.precision(n,a,b,full)
    local d=math.max(M.decimals(a),M.decimals(b))
    local s=M.fixed(n,full and math.min(10,d+5) or d)
    if full then
        local minimum=math.min(10,d+2)
        while M.decimals(s)>minimum and s:sub(-1)=="0" do s=s:sub(1,-2) end
    end
    if a:find(",",1,true) or b:find(",",1,true) then s=commas(s) end
    return s
end
function M.unit(c,t,p)
    if c==1 then return t=="C" and "deg C" or "K" end
    if c==2 then return p end
    if c<=4 then return "m^3/kg" end
    if c<=10 then return "kJ/kg" end
    return "kJ/(kg K)"
end
function M.native(c,n,t,p)
    if c==1 and t=="K" then return n-273.15 end
    if c==2 then return n*10^powers[p] end
    return n
end
function M.displayNumber(c,n,t,p)
    if c==1 and t=="K" then return n+273.15 end
    if c==2 then return n/10^powers[p] end
    return n
end
function M.display(row,c,t,p,full)
    local cell=row.cells[c]
    -- The entered property is a given value, not a rounded table estimate.
    if row.computed and row.known==c then
        return string.format("%.14g",M.displayNumber(c,cell.v,t,p))
    end
    if c==1 and t=="K" then return M.fixed(cell.v+273.15,2) end
    if c==2 and p~="kPa" then
        local s=(full and cell.full) or cell.s
        return M.fixed(cell.v/10^powers[p], M.decimals(s)+powers[p])
    end
    return (full and cell.full) or cell.s
end
function M.range(c,t,p)
    local lo,hi=math.huge,-math.huge
    for _,row in ipairs(TabTabData) do
        local n=M.displayNumber(c,row.cells[c].v,t,p)
        lo=math.min(lo,n); hi=math.max(hi,n)
    end
    return lo,hi
end
function M.nearest(c,input,t,p)
    local target=M.parse(input)
    if not target then return nil end
    local best,diff=1,math.huge
    for i,row in ipairs(TabTabData) do
        local distance=math.abs(M.displayNumber(c,row.cells[c].v,t,p)-target)
        if distance<diff then best=i; diff=distance end
    end
    return TabTabData[best],diff
end
function M.solveNative(c,target,id)
    if not M.finite(target) or not M.keys[c] then return nil,"Enter a finite number." end
    for _,row in ipairs(TabTabData) do
        if math.abs(row.cells[c].v-target)<=1e-12*math.max(1,math.abs(target)) then
            return row,"Exact source row"
        end
    end
    local gap
    for i=1,#TabTabData-1 do
        local a,b=TabTabData[i].cells[c].v,TabTabData[i+1].cells[c].v
        if a~=b and target>=math.min(a,b) and target<=math.max(a,b) then gap=i; break end
    end
    if not gap then return nil,"Outside the table range." end
    local a,b=TabTabData[gap],TabTabData[gap+1]
    local weight=(target-a.cells[c].v)/(b.cells[c].v-a.cells[c].v)
    local result={id=id or "preview",computed=true,known=c,nativeInput=target,after=gap,weight=weight,cells={}}
    for col=1,#M.keys do
        local y1,y2=a.cells[col],b.cells[col]
        local n=col==c and target or y1.v+weight*(y2.v-y1.v)
        result.cells[col]={v=n,s=M.precision(n,y1.s,y2.s,false),full=M.precision(n,y1.s,y2.s,true)}
    end
    return result
end
function M.solve(c,input,t,p,id)
    local n=M.parse(input)
    if not n then return nil,"Enter a finite number." end
    return M.solveNative(c,M.native(c,n,t,p),id)
end
function M.work(row,c,t,p)
    if not row.computed then return {"This is an exact textbook row.","No interpolation was applied."} end
    local a,b=TabTabData[row.after],TabTabData[row.after+1]
    local k=row.known
    return {
        M.keys[k].." = "..M.display(row,k,t,p,true).." "..M.unit(k,t,p),
        "x1 = "..M.display(a,k,t,p).."; x2 = "..M.display(b,k,t,p),
        "w = (x - x1) / (x2 - x1)",
        "w = "..M.fixed(row.weight,10),
        "y1 = "..M.display(a,c,t,p).."; y2 = "..M.display(b,c,t,p),
        M.keys[c].." = y1 + w * (y2 - y1)",
        "= "..M.display(row,c,t,p,true).." "..M.unit(c,t,p),
        "Linear estimate between source rows.",
    }
end
