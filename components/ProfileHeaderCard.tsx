import React, { useRef } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { QueryObserverResult } from '@tanstack/react-query';
import { format } from 'date-fns';

import { getInitials } from '@/utils/initials';
import ProfileImageUploader, { ProfileImageUploaderHandle } from './ProfileUpload';
import { useThemeContext } from '@/contexts/ThemedContext';
import { IExpUser } from '@/types';
import { cardSurface } from '@/utils/cardSurface';

const AVATAR_SIZE = 52;

type Props = {
  title: string;
  subtitle?: string;
  verified?: boolean;
  createdAt?: string;
  refetch: () => Promise<QueryObserverResult<IExpUser, Error>>;
};

export default function ProfileHeaderCard({
  title,
  subtitle,
  verified,
  createdAt,
  refetch,
}: Props) {
  const { colors } = useThemeContext();
  const uploaderRef = useRef<ProfileImageUploaderHandle>(null);

  const memberSince = createdAt ? `Member since ${format(new Date(createdAt), 'MMM yyyy')}` : '';

  return (
    <View style={[styles.card, cardSurface(colors)]}>
      <ProfileImageUploader
        ref={uploaderRef}
        refetch={refetch}
        size={AVATAR_SIZE}
        bordered={false}
        initials={getInitials(title)}
        showEditBadge={false}
      />

      <View
        style={styles.textCol}
        accessible
        accessibilityLabel={[title, verified ? 'verified account' : '', subtitle, memberSince]
          .filter(Boolean)
          .join(', ')}>
        <View style={styles.nameRow}>
          <Text style={[styles.name, { color: colors.title }]} numberOfLines={1}>
            {title}
          </Text>
          {verified && <MaterialIcons name="verified" size={14} color={colors.primary} />}
        </View>
        {!!subtitle && (
          <Text style={[styles.email, { color: colors.description }]} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Edit profile"
        accessibilityHint="Edit your details or change your profile photo"
        activeOpacity={0.7}
        onPress={() => uploaderRef.current?.open()}
        style={[styles.editBtn, { backgroundColor: `${colors.primary}14` }]}>
        <MaterialIcons name="edit" size={18} color={colors.primary} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 24,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  name: {
    fontSize: 15,
    fontFamily: 'Inter-600',
    flexShrink: 1,
  },
  email: {
    fontSize: 12,
    fontFamily: 'Inter-400',
    marginTop: 2,
  },
  editBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
