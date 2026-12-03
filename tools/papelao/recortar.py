# Recorta a figura de uma imagem (tira o fundo) para a miniatura de papelão. Uso: python3 recortar.py figura.png
# Corte antes, se a imagem tiver barras de ferramentas ou marcas embaixo. Precisa de: pip install rembg onnxruntime
import sys
from rembg import remove, new_session
from PIL import Image
import numpy as np

src = sys.argv[1]
name = src.rsplit('.', 1)[0]
im = Image.open(src).convert('RGB')
out = remove(im, session=new_session('isnet-general-use'), alpha_matting=True,
             alpha_matting_foreground_threshold=240, alpha_matting_background_threshold=15, alpha_matting_erode_size=6)
al = np.array(out)[:, :, 3]
ys, xs = np.where(al > 40)
out = out.crop((max(0, xs.min() - 4), max(0, ys.min() - 4), xs.max() + 5, ys.max() + 5))
k = 1024 / max(out.size)
out = out.resize((round(out.width * k), round(out.height * k)), Image.LANCZOS)
out.save(f'{name}.webp', quality=88, method=6)
print(f'{name}.webp', out.size[0], out.size[1])
