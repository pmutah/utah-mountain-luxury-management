/**
 * Provo Riverhouse photos saved from the Airbnb listing
 * https://www.airbnb.com/rooms/1734198667098293839 on 2026-12-04.
 *
 * They live on our host. The share page does not hotlink Airbnb.
 * Drawings stay labeled as drawings. Two byte-identical copies were dropped.
 */
import { houseGallery } from './house-photos';
import type { HouseId } from './market/types';

export type RiverSharePhoto = {
  src: string;
  alt: string;
  caption: string;
};

export const RIVER_SHARE_PHOTOS: RiverSharePhoto[] = [
  { src: '/houses/river/share/share-01.jpg', alt: 'Architectural rendering', caption: 'Architectural rendering' },
  { src: '/houses/river/share/share-02.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-03.jpg', alt: 'Architectural rendering of the game room', caption: 'Architectural rendering of the game room' },
  { src: '/houses/river/share/share-04.jpg', alt: 'Architectural rendering', caption: 'Architectural rendering' },
  { src: '/houses/river/share/share-05.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-06.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-07.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-08.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-09.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-10.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-11.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-12.jpg', alt: 'Site plan', caption: 'Site plan' },
  { src: '/houses/river/share/share-13.jpg', alt: 'Floor plan, main level', caption: 'Floor plan, main level' },
  { src: '/houses/river/share/share-14.jpg', alt: 'Floor plan, bedroom level', caption: 'Floor plan, bedroom level' },
  { src: '/houses/river/share/share-15.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-16.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-17.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-18.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-19.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-20.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-21.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-22.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-23.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-24.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-25.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-26.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-27.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-28.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-29.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-30.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-31.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-32.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-33.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-34.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-35.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-36.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-37.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-38.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-39.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-40.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-41.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-42.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-43.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-44.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-45.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-46.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-47.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-48.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-49.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-50.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-51.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-52.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-53.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-54.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-55.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-56.jpg', alt: 'Listing photo', caption: 'Listing photo' },
  { src: '/houses/river/share/share-59.jpg', alt: 'Listing photo', caption: 'Listing photo' },
];

/** The Riverhouse uses the Airbnb set. Ranch and Lindon keep the gallery already on the house page. */
export function sharePhotos(house: HouseId): RiverSharePhoto[] {
  if (house === 'river') return RIVER_SHARE_PHOTOS;
  return houseGallery(house).map((photo) => ({ src: photo.src, alt: photo.caption, caption: photo.caption }));
}
