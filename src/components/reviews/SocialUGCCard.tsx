import Image from 'next/image';
import type { UGCPost } from '@/lib/reviews/mock-ugc';
import { PhoneCard } from './PhoneCard';

export function SocialUGCCard({ post }: { post: UGCPost }) {
  return (
    <PhoneCard>
      <Image src={post.imageUrl} alt={post.caption} fill className="object-cover" sizes="260px" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
      <div className="absolute bottom-0 inset-x-0 p-4">
        <p className="text-white text-sm font-medium leading-snug">{post.caption}</p>
        <p className="text-white/70 text-xs mt-1">{post.handle}</p>
      </div>
    </PhoneCard>
  );
}
