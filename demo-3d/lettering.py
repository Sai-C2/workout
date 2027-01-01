"""Final-size proof graphics. Use Blender's own image buffers and font engine."""
from pathlib import Path
import imbuf
import blf
import numpy as np

LABELS = {
    'pushup': ('High plank','Lowered','Chest, triceps and shoulders'),
    'row1': ('Arm down','Squeeze','Back and biceps'),
    'goblet': ('Standing','Squat','Quads and glutes')
}

def sheet(path,name,title,rows):
    img = imbuf.load(str(path.with_suffix('.png')))
    w,h = img.size
    navy = (22,38,63)
    line = (192,205,217)
    with img.with_buffer(write=True) as buf:
        pixels = np.asarray(buf)[::-1]
        assert pixels.dtype==np.uint8
        alpha = pixels[:,:,3:].astype(np.float32)/255
        rgb = pixels[:,:,:3]
        rgb[:] = np.rint(rgb*alpha+(1-alpha)*np.array([238,242,245],dtype=np.float32))
        pixels[:,:,3] = 255
        rgb[:111] = navy
        rgb[45:67,556:578] = (242,84,45)
        for row in rows:
            y = row['y']+40
            rgb[y:y+3,39:454] = rgb[y:y+3,666:1081] = line
            if row['title']!='Top':
                b = row['base']+1
                rgb[b:b+3,42:518] = rgb[b:b+3,602:1078] = line
    font = blf.load('C:/Windows/Fonts/segoeuib.ttf')
    def text(t,x,y,size,color,center=True):
        blf.size(font,size)
        width = blf.dimensions(font,t)[0]
        blf.position(font,round(x-width/2 if center else x),h-y-size*.35,0)
        blf.color(font,*(q/255 for q in color),1)
        blf.draw_buffer(font,t)
    left,right,muscles = LABELS[name]
    with blf.bind_imbuf(font,img):
        text(title,38,54,56,(255,255,255),False)
        text(muscles,598,56,33,(255,255,255),False)
        text(left,280,158,43,navy)
        text(right,840,158,43,navy)
        for row in rows:
            text(row['title'],560,row['y']+40,38,(10,114,109))
    imbuf.write(img,filepath=str(Path(__file__).resolve().parent/'sheets'/(name+'.png')))
    img.free()
