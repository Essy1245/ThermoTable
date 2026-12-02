-- Host-side TI API stand-in. It executes the actual app's handlers and renderer.
on={}
platform={window={width=function() return 318 end,height=function() return 212 end,
    invalidate=function() end}}
local clipboardText=""
clipboard={addText=function(s) clipboardText=s end,getText=function() return clipboardText end}
document={markChanged=function() end}
toolpalette={register=function(menu) _G.testMenu=menu end,enableCopy=function() end,enablePaste=function() end}
local vars={}
var={store=function(k,v) vars[k]=v end,recall=function(k) return vars[k] end}
local fontSize, fontWeight=8,"r"
local output={}
local color="rgb(0,0,0)"
local function xml(s) return tostring(s):gsub("&","&amp;"):gsub("<","&lt;"):gsub(">","&gt;"):gsub('"',"&quot;") end
testGC={
    setFont=function(_,family,weight,size) fontSize=size; fontWeight=weight end,
    setColorRGB=function(_,r,g,b) color=string.format("rgb(%d,%d,%d)",r,g,b) end,
    getStringWidth=function(_,s) return #s*fontSize*0.70 end,
    fillRect=function(_,x,y,w,h) output[#output+1]=string.format('<rect x="%g" y="%g" width="%g" height="%g" fill="%s"/>',x,y,w,h,color) end,
    drawRect=function(_,x,y,w,h) output[#output+1]=string.format('<rect x="%g" y="%g" width="%g" height="%g" fill="none" stroke="%s"/>',x,y,w,h,color) end,
    drawLine=function(_,x,y,x2,y2) output[#output+1]=string.format('<path d="M %g %g L %g %g" stroke="%s"/>',x,y,x2,y2,color) end,
    drawArc=function(_,x,y,w,h) output[#output+1]=string.format('<ellipse cx="%g" cy="%g" rx="%g" ry="%g" fill="none" stroke="%s"/>',x+w/2,y+h/2,w/2,h/2,color) end,
    drawString=function(_,s,x,y) output[#output+1]=string.format('<text x="%g" y="%g" fill="%s" font-family="DejaVu Sans" font-size="%gpt" font-weight="%s">%s</text>',x,y+fontSize*1.05,color,fontSize,fontWeight=="b" and "700" or "400",xml(s)) end,
}
function testRender(path)
    output={}; on.paint(testGC)
    assert(not table.concat(output):find("TabTab runtime diagnostic",1,true),table.concat(output))
    if path then
        local f=assert(io.open(path,"w")); f:write('<svg xmlns="http://www.w3.org/2000/svg" width="318" height="212" viewBox="0 0 318 212">',table.concat(output),'</svg>'); f:close()
    end
    return table.concat(output)
end
function testCopy() return clipboardText end
