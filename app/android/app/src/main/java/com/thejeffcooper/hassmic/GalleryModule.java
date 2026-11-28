package com.thejeffcooper.hassmic;

import android.content.ContentResolver;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;

import java.util.ArrayList;
import java.util.List;

/** Reads device gallery photos for the wall-display screensaver. */
public class GalleryModule extends ReactContextBaseJavaModule {

  public GalleryModule(ReactApplicationContext context) {
    super(context);
  }

  @Override
  public String getName() {
    return "GalleryModule";
  }

  /**
   * Resolve recent images to content:// URIs that React Native Image can load.
   * An optional folder path restricts results (gallery folder or DCIM path).
   */
  @ReactMethod
  public void getPhotos(int count, String folderPath, Promise promise) {
    int limit = Math.max(1, Math.min(count, 200));
    String[] projection = {MediaStore.Images.Media._ID};
    String selection = null;
    String[] selectionArgs = null;
    String sortOrder = MediaStore.Images.Media.DATE_ADDED + " DESC";

    if (folderPath != null && !folderPath.trim().isEmpty()) {
      String folder = folderPath.trim();
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        String relative = folder;
        String prefix = "/storage/emulated/0/";
        if (relative.startsWith(prefix)) {
          relative = relative.substring(prefix.length());
        }
        selection = MediaStore.Images.Media.RELATIVE_PATH + " LIKE ?";
        selectionArgs = new String[] {"%" + relative + "%"};
      } else {
        selection = MediaStore.Images.Media.DATA + " LIKE ?";
        selectionArgs = new String[] {folder + "%"};
      }
    }

    List<String> photos = new ArrayList<>();
    ContentResolver resolver = getReactApplicationContext().getContentResolver();
    try (Cursor cursor = resolver.query(
        MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
        projection,
        selection,
        selectionArgs,
        sortOrder)) {
      if (cursor != null) {
        int idColumn = cursor.getColumnIndexOrThrow(MediaStore.Images.Media._ID);
        while (cursor.moveToNext() && photos.size() < limit) {
          long id = cursor.getLong(idColumn);
          Uri uri = Uri.withAppendedPath(
              MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
              String.valueOf(id));
          photos.add(uri.toString());
        }
      }
      promise.resolve(photos);
    } catch (Exception e) {
      promise.reject("GALLERY_ERROR", e.getMessage(), e);
    }
  }
}
