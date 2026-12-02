dofile("nspire/tests/runtime.lua")
dofile("nspire/build/TabTab_A4.lua")
local C=TabTabCore
local count=0
local function check(ok,message) count=count+1; assert(ok,message) end
local function near(a,b) return math.abs(a-b)<=1e-10*math.max(1,math.abs(b)) end
check(#TabTabData==76,"76 source rows")
check(TabTabData[1].cells[3].s=="0.001000","Preserve trailing zeros")
check(C.display(TabTabData[21],1,"K","kPa")=="373.15","Kelvin display")
check(C.display(TabTabData[21],2,"C","MPa")=="0.10142","Pressure precision")
check(C.display(TabTabData[21],2,"C","bar")=="1.0142","bar precision")
for _,s in ipairs({"", "nan", "inf", "1e999", "1.2.3"}) do check(not C.parse(s),"Invalid input "..s) end
check(C.parse("1,234.5")==1234.5,"Grouped input")
check(C.fixed(102.5,0)=="103" and C.fixed(1.125,2)=="1.13","Match JS exact-half rounding")
check(C.fixed(2.675,2)=="2.67","Do not round binary-below-half values up")
for i=1,75 do
    for c=1,13 do
        local a,b=TabTabData[i],TabTabData[i+1]
        if a.cells[c].v~=b.cells[c].v then
            local x=(a.cells[c].v+b.cells[c].v)/2
            local row=C.solveNative(c,x,"test")
            check(row~=nil,"Every in-range source gap solves")
            if row.computed then
                local r1,r2=TabTabData[row.after],TabTabData[row.after+1]
                for y=1,13 do
                    local expected=y==c and x or r1.cells[y].v+row.weight*(r2.cells[y].v-r1.cells[y].v)
                    check(near(row.cells[y].v,expected),"Independent interpolation equality")
                end
            end
        end
    end
end
local row=assert(C.solve(1,"102.5","C","kPa"))
check(row.computed and near(row.weight,0.5),"Midpoint solve")
check(C.display(row,1,"C","kPa")=="102.5","Keep the given value visible without table rounding")
check(C.display(row,1,"K","kPa")=="375.65","Convert the given value without losing it")
check(near(row.cells[8].v,(419.17+440.28)/2),"Forward enthalpy")
local reverse=assert(C.solve(8,tostring(row.cells[8].v),"C","kPa"))
check(near(reverse.cells[1].v,102.5),"Reverse solve from enthalpy")
local kelvin=assert(C.solve(1,"375.65","K","kPa"))
check(near(kelvin.cells[8].v,row.cells[8].v),"Unit-independent interpolation")
check(not C.solve(1,"-20","C","kPa"),"Reject extrapolation")
check(C.solve(1,"100","C","kPa").id=="r21","Exact match reuses source row")
local function key(s) for c in s:gmatch(".") do on.charIn(c) end end
testRender("nspire/build/table-preview.svg")
on.charIn("i"); key("102.5"); on.enterKey()
local saved=on.save()
check(#saved.specs==1 and saved.pins.i1,"Solved row inserted and pinned")
check(saved.selected=="i1","Solved row focused")
testRender("nspire/build/solved-preview.svg")
on.charIn("w"); testRender("nspire/build/work-preview.svg"); on.escapeKey()
on.charIn("u"); on.charIn("b")
saved=on.save()
on.restore(saved)
check(on.save().temp=="K" and on.save().press=="MPa","Units restored")
check(on.save().selected=="i1" and #on.save().specs==1,"Solved row restored")
on.charIn("v")
check(near(var.recall("tt_t"),375.65),"CAS exports current temperature units")
check(var.recall("tt_tunit")=="K" and var.recall("tt_punit")=="MPa","CAS unit labels")
on.copy(); check(testCopy():find("%[interpolated%]")~=nil,"Text export marks estimates")
on.charIn("s"); testRender("nspire/build/snippet-preview.svg"); on.escapeKey()
on.enterKey(); on.arrowKey("down"); on.charIn("c"); testRender()
on.escapeKey(); on.charIn("f"); on.charIn("p"); testRender(); on.arrowKey("down"); on.enterKey(); testRender()
on.escapeKey(); on.charIn("f"); on.charIn("h")
for _=1,3 do testRender(); on.arrowKey("right") end
on.escapeKey(); on.charIn("j"); key("100"); on.enterKey(); testRender()
for _=1,80 do on.arrowKey("down"); testRender() end
for _=1,80 do on.arrowKey("up"); testRender() end
on.restore({version=1,temp="bogus",press="bad",specs={{col=-9,value=1,id="bad"}}})
testRender()
print("PASS: "..count.." mathematical, state, export, input, and render assertions.")
