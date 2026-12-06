import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/lib/apiClient';
import {
  CreateGoalContributionDto,
  CreateGoalDto,
  IGoal,
  IGoalDetail,
  UpdateGoalDto,
} from '@/types';

export const goalKeys = {
  goals: ['goals'] as const,
  goalDetail: (id: string) => ['goalDetail', id] as const,
};

export const useGoals = () => {
  const { data, isLoading, isError, error, refetch } = useQuery<IGoal[], Error>({
    queryKey: goalKeys.goals,
    queryFn: async () => (await apiClient.get('/expensify/goals')).data,
  });

  return {
    goals: data || [],
    loading: isLoading,
    error: isError ? error?.message : null,
    refetch,
  };
};

export const useGoal = (id: string) => {
  const { data, isLoading, isError, error, refetch } = useQuery<IGoalDetail, Error>({
    queryKey: goalKeys.goalDetail(id),
    queryFn: async () => (await apiClient.get(`/expensify/goals/${id}`)).data,
    enabled: !!id,
  });

  return {
    goal: data || null,
    loading: isLoading,
    error: isError ? error?.message : null,
    refetch,
  };
};

const useInvalidateGoals = () => {
  const queryClient = useQueryClient();
  return (id?: string) => {
    queryClient.invalidateQueries({ queryKey: goalKeys.goals });
    if (id) queryClient.invalidateQueries({ queryKey: goalKeys.goalDetail(id) });
  };
};

export const useAddGoal = () => {
  const invalidate = useInvalidateGoals();
  return useMutation({
    mutationFn: async (data: CreateGoalDto) =>
      (await apiClient.post('/expensify/goals', data)).data,
    onSuccess: () => invalidate(),
  });
};

export const useUpdateGoal = () => {
  const invalidate = useInvalidateGoals();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateGoalDto }) =>
      (await apiClient.put(`/expensify/goals/${id}`, data)).data,
    onSuccess: (_, { id }) => invalidate(id),
  });
};

export const useDeleteGoal = () => {
  const invalidate = useInvalidateGoals();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/expensify/goals/${id}`);
    },
    onSuccess: () => invalidate(),
  });
};

export const useAddGoalContribution = () => {
  const invalidate = useInvalidateGoals();
  return useMutation({
    mutationFn: async ({ goalId, data }: { goalId: string; data: CreateGoalContributionDto }) =>
      (await apiClient.post(`/expensify/goals/${goalId}/contributions`, data)).data,
    onSuccess: (_, { goalId }) => invalidate(goalId),
  });
};

export const useDeleteGoalContribution = () => {
  const invalidate = useInvalidateGoals();
  return useMutation({
    mutationFn: async ({ goalId, contributionId }: { goalId: string; contributionId: string }) => {
      await apiClient.delete(`/expensify/goals/${goalId}/contributions/${contributionId}`);
    },
    onSuccess: (_, { goalId }) => invalidate(goalId),
  });
};
