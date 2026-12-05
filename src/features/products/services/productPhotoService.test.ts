import {
  CameraPermissionError,
  copyProductPhoto,
  pickProductPhoto,
  readProductLabel,
  removeProductPhoto,
  uploadProductPhoto,
} from '@/features/products/services/productPhotoService';

const mockGetSession = jest.fn();
const mockUpload = jest.fn();
const mockCopy = jest.fn();
const mockRemove = jest.fn();
const mockInvoke = jest.fn();
const mockReadBytes = jest.fn();
const mockReadBase64 = jest.fn();
const mockManipulate = jest.fn();
const mockRequestCameraPermissions = jest.fn();
const mockLaunchCamera = jest.fn();
const mockLaunchLibrary = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getSession: () => mockGetSession() },
    storage: {
      from: () => ({
        upload: (path: string, body: ArrayBuffer, options: object) =>
          mockUpload(path, body, options),
        copy: (from: string, to: string) => mockCopy(from, to),
        remove: (paths: string[]) => mockRemove(paths),
      }),
    },
    functions: { invoke: (name: string, options: object) => mockInvoke(name, options) },
  },
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'fresh-uuid' }));
jest.mock('expo-file-system', () => ({
  File: class {
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
    arrayBuffer() {
      return mockReadBytes(this.uri);
    }
    base64() {
      return mockReadBase64(this.uri);
    }
  },
}));
jest.mock('expo-image-manipulator', () => ({
  ImageManipulator: { manipulate: (uri: string) => mockManipulate(uri) },
  SaveFormat: { JPEG: 'jpeg' },
}));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: () => mockRequestCameraPermissions(),
  launchCameraAsync: (options: object) => mockLaunchCamera(options),
  launchImageLibraryAsync: (options: object) => mockLaunchLibrary(options),
}));

const savedJpeg = { uri: 'file:///cache/photo.jpg', width: 960, height: 960 };

// What the picker returns for a photo of the given width.
function picked(width: number) {
  return { canceled: false, assets: [{ uri: 'file:///picker/photo.heic', width, height: width }] };
}

// A manipulator that saves savedJpeg; returns its context and image to check.
function prepareManipulator() {
  const image = { saveAsync: jest.fn().mockResolvedValue(savedJpeg), release: jest.fn() };
  const context = {
    resize: jest.fn(),
    renderAsync: jest.fn().mockResolvedValue(image),
    release: jest.fn(),
  };
  mockManipulate.mockReturnValue(context);
  return { context, image };
}

function signInAs(userId: string | null) {
  mockGetSession.mockResolvedValue({
    data: { session: userId ? { user: { id: userId } } : null },
    error: null,
  });
}

beforeEach(() => {
  for (const mock of [
    mockGetSession,
    mockUpload,
    mockCopy,
    mockRemove,
    mockInvoke,
    mockReadBytes,
    mockReadBase64,
    mockManipulate,
    mockRequestCameraPermissions,
    mockLaunchCamera,
    mockLaunchLibrary,
  ]) {
    mock.mockReset();
  }
});

describe('pickProductPhoto', () => {
  it('stops with a permission error, without opening the camera, when access is denied', async () => {
    mockRequestCameraPermissions.mockResolvedValue({ granted: false });
    await expect(pickProductPhoto('camera')).rejects.toBeInstanceOf(CameraPermissionError);
    expect(mockLaunchCamera).not.toHaveBeenCalled();
  });

  it('opens the camera once access is granted', async () => {
    mockRequestCameraPermissions.mockResolvedValue({ granted: true });
    mockLaunchCamera.mockResolvedValue(picked(960));
    prepareManipulator();
    await expect(pickProductPhoto('camera')).resolves.toEqual(savedJpeg);
    expect(mockLaunchLibrary).not.toHaveBeenCalled();
  });

  it('returns null when the user cancels, and never asks for the camera from the library', async () => {
    mockLaunchLibrary.mockResolvedValue({ canceled: true, assets: null });
    await expect(pickProductPhoto('library')).resolves.toBeNull();
    expect(mockRequestCameraPermissions).not.toHaveBeenCalled();
    expect(mockManipulate).not.toHaveBeenCalled();
  });

  it('shrinks a wide photo to 960 px and re-saves it as a JPEG', async () => {
    mockLaunchLibrary.mockResolvedValue(picked(4032));
    const { context, image } = prepareManipulator();
    await expect(pickProductPhoto('library')).resolves.toEqual(savedJpeg);
    expect(mockManipulate).toHaveBeenCalledWith('file:///picker/photo.heic');
    expect(context.resize).toHaveBeenCalledWith({ width: 960 });
    expect(image.saveAsync).toHaveBeenCalledWith(expect.objectContaining({ format: 'jpeg' }));
  });

  it('also resizes when the picker reports a width of 0', async () => {
    mockLaunchLibrary.mockResolvedValue(picked(0));
    const { context } = prepareManipulator();
    await pickProductPhoto('library');
    expect(context.resize).toHaveBeenCalledWith({ width: 960 });
  });

  it('keeps a photo that is already small enough at its own size', async () => {
    mockLaunchLibrary.mockResolvedValue(picked(800));
    const { context, image } = prepareManipulator();
    await pickProductPhoto('library');
    expect(context.resize).not.toHaveBeenCalled();
    expect(image.saveAsync).toHaveBeenCalled();
  });

  it('releases the native image and context even when saving fails', async () => {
    mockLaunchLibrary.mockResolvedValue(picked(4032));
    const { context, image } = prepareManipulator();
    const failure = new Error('No space left on device');
    image.saveAsync.mockRejectedValue(failure);
    await expect(pickProductPhoto('library')).rejects.toBe(failure);
    expect(image.release).toHaveBeenCalledTimes(1);
    expect(context.release).toHaveBeenCalledTimes(1);
  });
});

describe('uploadProductPhoto', () => {
  it('refuses to upload when nobody is signed in', async () => {
    signInAs(null);
    await expect(uploadProductPhoto('file:///cache/photo.jpg')).rejects.toThrow('Not signed in');
    expect(mockReadBytes).not.toHaveBeenCalled();
    expect(mockUpload).not.toHaveBeenCalled();
  });

  it('refuses a photo file that reads back under 100 bytes', async () => {
    signInAs('u1');
    mockReadBytes.mockResolvedValue(new ArrayBuffer(99));
    await expect(uploadProductPhoto('file:///cache/photo.jpg')).rejects.toThrow(
      'The photo file could not be read',
    );
    expect(mockUpload).not.toHaveBeenCalled();
  });

  it("uploads the file to a fresh name in the user's folder, never overwriting", async () => {
    signInAs('u1');
    const body = new ArrayBuffer(100);
    mockReadBytes.mockResolvedValue(body);
    mockUpload.mockResolvedValue({ data: { path: 'u1/fresh-uuid.jpg' }, error: null });
    await expect(uploadProductPhoto('file:///cache/photo.jpg')).resolves.toBe('u1/fresh-uuid.jpg');
    expect(mockReadBytes).toHaveBeenCalledWith('file:///cache/photo.jpg');
    expect(mockUpload).toHaveBeenCalledWith('u1/fresh-uuid.jpg', body, {
      contentType: 'image/jpeg',
      upsert: false,
    });
  });

  it('throws the storage error when the upload fails', async () => {
    signInAs('u1');
    mockReadBytes.mockResolvedValue(new ArrayBuffer(2048));
    const error = { message: 'new row violates row-level security policy' };
    mockUpload.mockResolvedValue({ data: null, error });
    await expect(uploadProductPhoto('file:///cache/photo.jpg')).rejects.toBe(error);
  });
});

describe('copyProductPhoto', () => {
  it('copies into the same user folder under a fresh name', async () => {
    mockCopy.mockResolvedValue({ data: { path: 'u1/fresh-uuid.jpg' }, error: null });
    await expect(copyProductPhoto('u1/serum.jpg')).resolves.toBe('u1/fresh-uuid.jpg');
    expect(mockCopy).toHaveBeenCalledWith('u1/serum.jpg', 'u1/fresh-uuid.jpg');
  });

  it('throws the storage error when the copy fails', async () => {
    const error = { message: 'Object not found' };
    mockCopy.mockResolvedValue({ data: null, error });
    await expect(copyProductPhoto('u1/serum.jpg')).rejects.toBe(error);
  });
});

describe('readProductLabel', () => {
  it('sends the photo as base64 and returns what the label says', async () => {
    mockReadBase64.mockResolvedValue('bGFiZWw=');
    mockInvoke.mockResolvedValue({
      data: {
        name: 'Night Serum',
        brand: 'Mellow Lab',
        category: 'serum',
        packaging: 'dropper',
        sizeMl: 30,
        actives: ['acids', 'retinoid'],
      },
      error: null,
      response: { status: 200 },
    });
    await expect(readProductLabel('file:///cache/photo.jpg')).resolves.toEqual({
      name: 'Night Serum',
      brand: 'Mellow Lab',
      category: 'serum',
      packaging: 'dropper',
      sizeMl: 30,
      actives: ['retinoid', 'acids'],
    });
    expect(mockReadBase64).toHaveBeenCalledWith('file:///cache/photo.jpg');
    expect(mockInvoke).toHaveBeenCalledWith(
      'read-product-label',
      expect.objectContaining({ body: { image: 'bGFiZWw=' } }),
    );
  });

  it.each([
    [404, 'the function is not deployed'],
    [503, 'the function has no working key'],
  ])('returns null for %i, when %s', async (status) => {
    mockReadBase64.mockResolvedValue('bGFiZWw=');
    mockInvoke.mockResolvedValue({
      data: null,
      error: new Error('Edge Function returned a non-2xx status code'),
      response: { status },
    });
    await expect(readProductLabel('file:///cache/photo.jpg')).resolves.toBeNull();
  });

  it('throws any other server error', async () => {
    mockReadBase64.mockResolvedValue('bGFiZWw=');
    const error = new Error('Edge Function returned a non-2xx status code');
    mockInvoke.mockResolvedValue({ data: null, error, response: { status: 500 } });
    await expect(readProductLabel('file:///cache/photo.jpg')).rejects.toBe(error);
  });

  it('throws when the request never reached the function', async () => {
    mockReadBase64.mockResolvedValue('bGFiZWw=');
    const error = new Error('Failed to send a request to the Edge Function');
    mockInvoke.mockResolvedValue({ data: null, error, response: undefined });
    await expect(readProductLabel('file:///cache/photo.jpg')).rejects.toBe(error);
  });
});

describe('removeProductPhoto', () => {
  it('asks storage to remove the file and never throws when that fails', async () => {
    mockRemove.mockRejectedValue(new Error('Network request failed'));
    expect(() => removeProductPhoto('u1/serum.jpg')).not.toThrow();
    expect(mockRemove).toHaveBeenCalledWith(['u1/serum.jpg']);
    // Lets an unhandled rejection surface, which Jest reports as a failure.
    await new Promise<void>((resolve) => setImmediate(resolve));
  });
});
