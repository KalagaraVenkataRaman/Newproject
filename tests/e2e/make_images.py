"""Generates the two test photos (a sharp synthetic leaf and a blurred copy)."""
import cv2, numpy as np
rng = np.random.default_rng(3)
img = np.zeros((900, 1200, 3), np.uint8); img[:] = (60, 90, 70)
img = cv2.add(img, rng.integers(0, 40, img.shape, dtype=np.uint8))
pts = np.array([[600,80],[880,300],[930,560],[760,800],[600,840],[440,800],[270,560],[320,300]], np.int32)
cv2.fillPoly(img, [pts], (48,150,70)); cv2.line(img, (600,100), (600,830), (40,110,50), 6)
for y in range(200, 800, 90):
    cv2.line(img, (600,y), (430,y+80), (40,110,50), 3); cv2.line(img, (600,y), (770,y+80), (40,110,50), 3)
for (x,y,r) in [(480,520,28),(700,380,22),(660,640,18),(520,330,14)]:
    cv2.circle(img, (x,y), r, (40,80,130), -1); cv2.circle(img, (x,y), r+6, (60,150,170), 3)
img = cv2.add(img, rng.integers(0, 25, img.shape, dtype=np.uint8))
cv2.imwrite("leaf.jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 90]); cv2.imwrite("blurry.jpg", cv2.GaussianBlur(img, (61,61), 25))
