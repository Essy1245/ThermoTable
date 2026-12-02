-- Never leave a blank page if a device-specific API rejects a call.
local failure
local function diagnostic(gc)
    gc:setColorRGB(185,52,36)
    gc:fillRect(0,0,platform.window:width(),platform.window:height())
    gc:setColorRGB(255,255,255)
    gc:drawString("Tabs runtime diagnostic",6,8,"top")
    local value=tostring(failure or "Starting Tabs...")
    local y=32
    while #value>0 and y<platform.window:height()-15 do
        gc:drawString(value:sub(1,43),6,y,"top")
        value=value:sub(44); y=y+17
    end
end
local function report(where,err)
    failure=where..": "..tostring(err)
    platform.window:invalidate()
end
on.paint=diagnostic
