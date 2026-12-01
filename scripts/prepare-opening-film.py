"""Cut the Unity film from the real ball drop, a photographed felt macro and four archive stills."""
from pathlib import Path
import subprocess
import tempfile

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage, signal
from scipy.interpolate import PchipInterpolator


ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / 'media'
ASSETS = ROOT / 'public' / 'assets'
SIZE = (1152, 864)
FPS = 25
SOURCE_SIZE = (1366, 720)
CROP = (160, 0, 1120, 720)
FIRST = 19
IMPACT = 42
LIFT = 44
LAST = 63
LOOP_FRAMES = 12
LOOP_FADE = 7

# Centre of the same photographed ball on the half-size source monitor. Several
# other balls cross its old path in frames 50–53 while it approaches the lens.
ORIGINAL_TRACK = (
    (330.8, 163.0), (324.8, 148.9), (319.2, 137.3), (313.4, 124.9), (307.3, 113.3),
    (301.4, 103.0), (295.6, 94.7), (289.2, 87.5), (282.8, 81.5), (275.8, 76.6),
    (268.2, 73.2), (262.2, 70.1), (255.8, 68.1), (249.4, 67.4), (242.8, 67.5),
    (236.1, 68.3), (229.6, 71.0), (223.4, 74.0), (216.9, 77.5), (210.2, 81.1),
)
CROSSING_BALL = {50: (301.2, 119.0), 51: (290.7, 96.0), 52: (280.6, 76.1), 53: (271.0, 61.4)}
# Projected optical centres start at the measured lift-off velocity and curve up,
# then inward. Only the foreground ball changes distance; the camera plate is unscaled.
TIMES = (0, 1, 3, 5, 7, 10, 13, 15, 17, 19)
CENTRE_X = PchipInterpolator(TIMES, (601.9, 588, 567, 555, 554, 566, 578, 583, 582, 579))
CENTRE_Y = PchipInterpolator(TIMES, (391.2, 360, 325, 315, 324, 357, 397, 420, 433, 440))
# Reciprocal distance falls over the flight. The last exposures are inside the
# apparent silhouette, even at the corners of the widest display crop.
RADIUS = PchipInterpolator(
    (0, 2, 5, 7, 9, 11, 13, 15, 16, 17, 18, 19),
    (26.5, 30.5, 40.5, 53, 75, 114, 197, 379, 530, 766, 1040, 1370),
)
PHOTO_CUTS = (
    # file, hold in frames, vertical crop anchor, start/end magnification
    ('training-view', 50, .59, 1.000, 1.018),
    ('courtside-focus', 50, .45, 1.015, 1.000),
    ('bisbal-team', 50, .48, 1.000, 1.012),
    ('doubles-team', 65, .45, 1.018, 1.000),
)


def ffmpeg(*options):
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', *map(str, options)], check=True)


def ease(value):
    t = np.clip(value, 0, 1)
    return t * t * (3 - 2 * t)


def originals(work):
    raw = work / 'court.rgb'
    count = LAST + 11
    ffmpeg('-i', MEDIA / 'clay-court.mp4', '-frames:v', count, '-an', '-pix_fmt', 'rgb24',
           '-threads', 1, '-f', 'rawvideo', raw)
    return np.memmap(raw, dtype='uint8', mode='r', shape=(count, SOURCE_SIZE[1], SOURCE_SIZE[0], 3))


def reframe(frame):
    return Image.fromarray(np.asarray(frame)).crop(CROP).resize(SIZE, Image.Resampling.LANCZOS)


def matching_patch(source, number, x, y):
    """Recover actual clay/fence pixels under the ball from neighbouring exposures."""
    half = 52
    search = 40
    scale = .5
    box = (x - half, y - half, x + half + 1, y + half + 1)
    side = 53
    yy, xx = np.mgrid[:side, :side]
    surround = np.hypot(xx - 26, yy - 26)
    mask = ((surround > 16) & (surround < 26)).astype('float32')

    def grayscale(rgb, size):
        img = Image.fromarray(rgb).convert('L').resize(size, Image.Resampling.BILINEAR)
        gray = np.asarray(img, dtype='float32')
        return gray - .6 * ndimage.gaussian_filter(gray, 3.2)

    patch = np.asarray(source[number, box[1]:box[3], box[0]:box[2]])
    target = grayscale(patch, (side, side))
    samples = []
    for delta in (-9, -6, -4, 4, 6, 9):
        donor = source[number + delta]
        expanded = donor[box[1]-search:box[3]+search, box[0]-search:box[2]+search]
        width = side + int(2 * search * scale)
        gray = grayscale(np.asarray(expanded), (width, width))
        # Weighted squared error over the ring ignores the original ball when
        # registering the handheld background. The luminance term retains lines.
        squared = signal.correlate(gray * gray, mask, mode='valid', method='fft')
        cross = signal.correlate(gray, mask * target, mode='valid', method='fft')
        distance = squared - 2 * cross + float((mask * target * target).sum())
        sy, sx = np.unravel_index(distance.argmin(), distance.shape)
        ox, oy = int(sx / scale) - search, int(sy / scale) - search
        candidate = donor[box[1]+oy:box[3]+oy, box[0]+ox:box[2]+ox]
        samples.append((float(distance[sy, sx]), candidate))
    samples.sort(key=lambda item: item[0])
    return box, np.median(np.stack([p for _, p in samples[:5]]), axis=0).astype('float32')


def lift_original(frame, source, number):
    # Remove only the marked ball at its old screen position, retaining the rest
    # of the genuine falling group. Its filmed contact and the next two frames
    # are untouched. The crossing ball in the background keeps its own trajectory.
    i = number - LIFT
    x, y = (round(v * 2) for v in ORIGINAL_TRACK[i])
    box, clean = matching_patch(source, number, x, y)
    yy, xx = np.mgrid[box[1]:box[3], box[0]:box[2]]
    distance = np.hypot((xx - x) / 27, (yy - y) / 30)
    alpha = 1 - ease((distance - .88) / .44)
    if number in CROSSING_BALL:
        nx, ny = CROSSING_BALL[number]
        crossing = np.hypot((xx - 2 * nx) / 24, (yy - 2 * ny) / 33)
        alpha *= ease((crossing - .79) / .20)
    dest = frame[box[1]:box[3], box[0]:box[2]]
    dest[:] = np.round(dest * (1 - alpha[..., None]) + clean * alpha[..., None]).astype('uint8')


def macro():
    # Real felt, rubber seam, surface wear and daylight shading. Coordinates mark
    # the photographed sphere in "Closeup of a tennis ball (2)", CC0, 3008 × 2000.
    with Image.open(MEDIA / 'tennis-ball-macro.jpg') as photo:
        rgb = np.asarray(photo.convert('RGB'), dtype='float32')
    centre = (1076., 1153.)
    axes = (655., 651.)
    angles = np.arange(720) * (2 * np.pi / 720)
    distance = np.linspace(.94, 1.055, 52)
    xx = centre[0] + axes[0] * np.cos(angles)[:, None] * distance
    yy = centre[1] + axes[1] * np.sin(angles)[:, None] * distance
    red, green, blue = [ndimage.map_coordinates(c, (yy, xx), order=1) for c in rgb.transpose(2, 0, 1)]
    fibre = (green - blue > 13) & (red + green > 100) & (green - .45 * red - .55 * blue > 8)
    profiles = np.max(np.where(fibre, distance, .94), axis=1)
    outline = ndimage.gaussian_filter1d(profiles, 2, mode='wrap')
    outline = np.clip(outline - ndimage.gaussian_filter1d(outline, 24, mode='wrap'), -.024, .024)
    return rgb, centre, axes, outline


def sampled_rgb(pixels, yy, xx):
    return np.stack([ndimage.map_coordinates(channel, (yy, xx), order=1, mode='nearest')
                     for channel in pixels.transpose(2, 0, 1)], axis=-1)


def approach_sample(material, source, number, time, xx, yy):
    photo, centre, axes, outline = material
    radius = float(RADIUS(time))
    cx, cy = CENTRE_X(time), CENTRE_Y(time)
    u = ((xx - cx) / radius).astype('float32')
    v = ((yy - cy) / radius).astype('float32')
    rho = np.hypot(u, v)
    spin = np.deg2rad(84 + 1.40 * time)
    rim_angle = (np.arctan2(v, u) + spin) * (720 / (2 * np.pi))
    rim = 1. + .50 * np.interp(rim_angle, np.arange(720), outline, period=720)
    edge_width = .85 + 1.50 * np.exp(-time / 4) + 2.1 * ease((radius - 240) / 640)
    alpha = ease((rim - rho) * radius / (2.4 * edge_width) + .5).astype('float32')

    # Pinhole camera/ray intersection with a photographed sphere. Up close the
    # camera sees a smaller cap of the felt. This changes perspective *within*
    # the ball, in addition to its silhouette. The underlying shot stays full size.
    k = radius / 835.
    safe_rho = np.minimum(rho, 1.)
    z = np.sqrt(1 + 1 / k**2)
    front = (z - np.sqrt(np.maximum(0, 1 - safe_rho**2))) / (1 + k*k * safe_rho**2)
    nx, ny, nz = u * k * front, v * k * front, z - front
    c, s = np.cos(spin), np.sin(spin)
    px, py = c * nx - s * ny, s * nx + c * ny
    tilt = .10 + .012 * time
    py = py * np.cos(tilt) - nz * np.sin(tilt)
    clamp = np.minimum(1., .966 / np.maximum(np.hypot(px, py), .001))
    rgb = sampled_rgb(photo, centre[1] + axes[1] * py * clamp, centre[0] + axes[0] * px * clamp)

    # Match the colour temperature of the clay shot; retain tonal variations
    # and low-saturation rubber in the actual macro instead of drawing a seam.
    red, green, blue = rgb.transpose(2, 0, 1)
    light = .45 * red + .47 * green + .08 * blue
    saturation = np.clip((green - blue) / 106., 0, 1.35)
    # Once close enough, natural contrast and individual fibres are visible.
    contrast = .76 + .20 * ease((time - 4) / 6)
    light = (light - 150) * contrast + 150
    felt = np.stack((32 + .84 * light + 10 * saturation,
                     22 + .81 * light + 11 * saturation,
                     26 + .77 * light - 37 * saturation), axis=-1)
    daylight = np.stack((1.025 * red + 6, .997 * green + 4, .98 * blue + 10), axis=-1)
    close_colour = .36 * ease((time - 5) / 9)
    felt = felt * (1 - close_colour) + daylight * close_colour

    if time < 6.4:
        # The first few growing silhouettes still carry the subject's original
        # per-frame blur and highlights. Gradually resolve real close-range detail.
        bx, by = ORIGINAL_TRACK[number - LIFT]
        factor = np.minimum(1, .91 / np.maximum(rho, .001))
        natural = sampled_rgb(source[number], 2 * by + v * 23.0 * factor, 2 * bx + u * 21.4 * factor)
        mix = ease((time - .35) / 5.5)
        felt = natural * (1 - mix) + felt * mix
    return np.clip(felt, 0, 255).astype('float32'), alpha


def foreground(plate, material, source, number):
    age = number - LIFT
    # Subframe shutter integration retains direction and speed on the last few
    # exposures. Near the glass the optics increasingly soften the actual fibres.
    start, stop = np.clip([age - .18, age + .18], 0, LAST - LIFT)
    travel = float(RADIUS(stop) - RADIUS(start) + np.hypot(
        CENTRE_X(stop) - CENTRE_X(start), CENTRE_Y(stop) - CENTRE_Y(start)))
    # Limit the spacing of subexposures in image space so even a very fast,
    # frame-filling ball leaves a continuous blur rather than repeated outlines.
    samples = max(3, int(np.ceil(travel / 2.5)))
    shutter = (np.arange(samples) + .5) / samples
    weights = np.sin(np.pi * shutter) ** .65
    weights /= weights.sum()
    times = start + shutter * (stop - start)
    maximum = max(float(RADIUS(t)) for t in times)
    left = max(0, int(min(CENTRE_X(t) for t in times) - maximum - 24))
    top = max(0, int(min(CENTRE_Y(t) for t in times) - maximum - 24))
    right = min(SIZE[0], int(max(CENTRE_X(t) for t in times) + maximum + 25))
    low = min(SIZE[1], int(max(CENTRE_Y(t) for t in times) + maximum + 25))
    yy, xx = np.mgrid[top:low, left:right].astype('float32')
    premult = np.zeros((low - top, right - left, 3), dtype='float32')
    coverage = np.zeros(premult.shape[:2], dtype='float32')
    for time, weight in zip(times, weights):
        rgb, alpha = approach_sample(material, source, number, float(time), xx, yy)
        premult += rgb * alpha[..., None] * weight
        coverage += alpha * weight
    radius = float(RADIUS(age))
    softness = .85 + 1.0 * np.exp(-age / 4.) + 3.1 * ease((radius - 300) / 610)
    premult = ndimage.gaussian_filter(premult, (softness, softness, 0))
    coverage = ndimage.gaussian_filter(coverage, softness)
    destination = np.asarray(plate.crop((left, top, right, low)), dtype='float32')
    result = premult + destination * (1. - coverage[..., None])
    plate.paste(Image.fromarray(np.clip(result.round(), 0, 255).astype('uint8')), (left, top))
    return plate


def still_frame(image, anchor, zoom):
    width, height = image.size
    full_width = min(width, height * SIZE[0] / SIZE[1])
    full_height = full_width * SIZE[1] / SIZE[0]
    cw, ch = full_width / zoom, full_height / zoom
    cx = width * .5
    cy = (height - full_height) * anchor + full_height / 2.
    return image.resize(SIZE, Image.Resampling.LANCZOS, (cx-cw/2, cy-ch/2, cx+cw/2, cy+ch/2))


def frames(source):
    texture = macro()
    for n in range(FIRST, LAST + 1):
        if n <= LIFT:
            yield reframe(source[n])
        else:
            frame = source[n].copy()
            if n < LAST - 1:
                lift_original(frame, source, n)
            plate = reframe(frame)
            focus = 1.9 * ease((n - LIFT - 2) / 8) + 2.7 * ease((n - LIFT - 10) / 5)
            if focus > .05:
                plate = plate.filter(ImageFilter.GaussianBlur(float(focus)))
            yield foreground(plate, texture, source, n)

    # A concealed cut after full-lens coverage. The photographic sequence uses
    # hard changes of shot size: wide court, profile, team on clay, awards portrait.
    for name, count, anchor, start, end in PHOTO_CUTS:
        with Image.open(MEDIA / 'originals' / f'{name}.jpg') as file:
            photo = file.convert('RGB')
        for index in range(count):
            zoom = start + (end - start) * float(ease(index / (count - 1)))
            image = still_frame(photo, anchor, zoom)
            yield image
    for n in range(LOOP_FRAMES):
        plate = reframe(source[FIRST - LOOP_FRAMES + n])
        yield Image.blend(image, plate, float(ease((n + 1) / LOOP_FADE))) if n < LOOP_FADE else plate


def build(work):
    source = originals(work)
    film = work / 'tennis-film.mp4'
    # Keep the full-speed ball action in the animated image. A single exposure
    # per photograph holds for the same duration as the corresponding film shot.
    fallback_holds = [1] * (LAST - FIRST + 1)
    for _, count, *_ in PHOTO_CUTS:
        fallback_holds.extend([count] + [0] * (count - 1))
    fallback_holds.extend([1] * LOOP_FRAMES)
    fallback_frames = []
    args = ['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'rawvideo', '-pixel_format', 'rgb24',
            '-video_size', f'{SIZE[0]}x{SIZE[1]}', '-framerate', str(FPS), '-i', '-', '-an',
            '-vf', 'scale=out_range=tv:out_color_matrix=bt709,format=yuv420p,setsar=1',
            '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-threads', '4',
            '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
            '-movflags', '+faststart', str(film)]
    with subprocess.Popen(args, stdin=subprocess.PIPE) as encoder:
        try:
            for index, image in enumerate(frames(source)):
                encoder.stdin.write(image.tobytes())
                if fallback_holds[index]:
                    fallback_frames.append(image.resize((640, 480), Image.Resampling.LANCZOS))
        finally:
            encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError('H.264 encoding failed')
    mobile = 'tennis-film-640.mp4'
    ffmpeg('-i', film, '-an', '-vf', 'scale=640:480', '-c:v', 'libx264', '-preset', 'slow',
           '-crf', '21', '-threads', 2, '-movflags', '+faststart', work / mobile)
    for width, name in [(1152, 'tennis-film-poster'), (640, 'tennis-film-poster-640')]:
        ffmpeg('-i', film, '-vf', f'scale={width}:-2',
               '-frames:v', 1, '-c:v', 'libwebp', '-quality', 89, work / f'{name}.webp')
    animation = 'tennis-film-loop.webp'
    fallback_frames[0].save(
        work / animation, save_all=True, append_images=fallback_frames[1:], loop=0,
        duration=[round(n * 1000 / FPS) for n in fallback_holds if n], quality=74, method=4,
    )
    for name in ('tennis-film.mp4', mobile, animation, 'tennis-film-poster.webp', 'tennis-film-poster-640.webp'):
        (ASSETS / name).write_bytes((work / name).read_bytes())


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as directory:
        build(Path(directory))
