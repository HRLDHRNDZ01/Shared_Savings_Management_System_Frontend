<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import EmptyState from '@/components/EmptyState.vue'
import { useAuthStore } from '@/stores/auth'
import { useSidebarStore, type MaintenanceUser } from '@/stores/sidebar'

type TabKey = 'users' | 'access'
type FormMode = 'create' | 'edit'
type ConfirmKind =
  | 'create-group'
  | 'save-menus'
  | 'save-users'
  | 'save-user'
  | 'delete-user'
  | 'reset-password'
type MessageTone = 'success' | 'error' | 'warn'

const router = useRouter()
const auth = useAuthStore()
const sidebarStore = useSidebarStore()

const activeTab = ref<TabKey>('users')
const selectedGroupId = ref('')
const newGroupName = ref('')
const newGroupDescription = ref('')
const draftMenuIds = ref<string[]>([])
const draftGroupIds = ref<Record<string, string>>({})
const userSearch = ref('')
const groupNameError = ref('')
const message = ref('')
const messageTone = ref<MessageTone>('success')
const confirmKind = ref<ConfirmKind | null>(null)
const confirmCancelBtn = ref<HTMLButtonElement | null>(null)
const formMode = ref<FormMode | null>(null)
const editingUserId = ref('')
const deleteTarget = ref<MaintenanceUser | null>(null)
const passwordTarget = ref<MaintenanceUser | null>(null)
const passwordError = ref('')
const passwordForm = reactive({
  newPassword: '',
  confirmPassword: '',
})
const passwordFieldErrors = reactive({
  newPassword: '',
  confirmPassword: '',
})
const formError = ref('')
const fieldErrors = reactive({
  username: '',
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
  groupId: '',
})
const userForm = reactive({
  username: '',
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  role: 'user' as 'admin' | 'user',
  groupId: '',
  password: '',
  confirmPassword: '',
})

const selectedGroup = computed(
  () => sidebarStore.groups.find((group) => group.id === selectedGroupId.value) || null,
)

const savedMenuIds = computed(() => [...(selectedGroup.value?.menuIds || [])].sort())

const menusDirty = computed(() => {
  const draft = [...draftMenuIds.value].sort()
  if (draft.length !== savedMenuIds.value.length) return true
  return draft.some((id, index) => id !== savedMenuIds.value[index])
})

const changedUsers = computed(() =>
  sidebarStore.users.filter((user) => {
    if (user.role === 'admin') return false
    return (draftGroupIds.value[user.id] ?? '') !== (user.groupId || '')
  }),
)

const usersDirty = computed(() => changedUsers.value.length > 0)

const filteredUsers = computed(() => {
  const query = userSearch.value.trim().toLowerCase()
  if (!query) return sidebarStore.users
  return sidebarStore.users.filter((user) => {
    const haystack = [
      user.name,
      user.firstName,
      user.lastName,
      user.email,
      user.username,
      user.role,
      user.groupName,
      groupLabel(user),
    ]
      .join(' ')
      .toLowerCase()
    return haystack.includes(query)
  })
})

const formTitle = computed(() => (formMode.value === 'edit' ? 'Edit user' : 'Add user'))

const confirmTitle = computed(() => {
  if (confirmKind.value === 'create-group') return 'Create user group'
  if (confirmKind.value === 'save-menus') return 'Save sidebar access'
  if (confirmKind.value === 'save-users') return 'Save user assignments'
  if (confirmKind.value === 'save-user') return formMode.value === 'edit' ? 'Save user changes' : 'Create user'
  if (confirmKind.value === 'delete-user') return 'Delete user'
  if (confirmKind.value === 'reset-password') return 'Update password'
  return 'Confirm save'
})

const confirmMessage = computed(() => {
  if (confirmKind.value === 'create-group') {
    return `Create the user group "${newGroupName.value.trim()}"? You can assign sidebar pages after it is saved.`
  }
  if (confirmKind.value === 'save-menus') {
    const groupName = selectedGroup.value?.name || 'this group'
    const count = draftMenuIds.value.length
    if (!count) {
      return `Save sidebar access for "${groupName}" with no pages selected? Members of this group will not see any sidebar pages.`
    }
    return `Save sidebar access for "${groupName}" with ${count} page${count === 1 ? '' : 's'} selected?`
  }
  if (confirmKind.value === 'save-users') {
    const count = changedUsers.value.length
    return `Save group assignments for ${count} user${count === 1 ? '' : 's'}? This updates which sidebar pages they can see.`
  }
  if (confirmKind.value === 'save-user') {
    const name = `${userForm.firstName.trim()} ${userForm.lastName.trim()}`.trim() || userForm.username.trim()
    return formMode.value === 'edit'
      ? `Save the changes for "${name}"?`
      : `Create the user account for "${name}"?`
  }
  if (confirmKind.value === 'delete-user') {
    return `Delete "${deleteTarget.value?.name || deleteTarget.value?.username || 'this user'}"? This cannot be undone.`
  }
  if (confirmKind.value === 'reset-password') {
    const name = passwordTarget.value?.name || passwordTarget.value?.username || 'this user'
    return `Set a new password for "${name}"? They will need to sign in with the new password.`
  }
  return 'Are you sure you want to save these changes?'
})

const confirmActionLabel = computed(() => {
  if (sidebarStore.isSaving) return confirmKind.value === 'delete-user' ? 'Deleting…' : 'Saving…'
  if (confirmKind.value === 'delete-user') return 'Delete'
  return 'Confirm save'
})

function setMessage(text: string, tone: MessageTone = 'success') {
  message.value = text
  messageTone.value = tone
}

function groupLabel(user: { role: string; groupId: string; groupName: string }) {
  if (user.role === 'admin') return 'Full access'
  if (user.groupName) return user.groupName
  if (user.groupId) {
    return sidebarStore.groups.find((group) => group.id === user.groupId)?.name || 'Assigned'
  }
  return 'No group'
}

function draftGroupName(userId: string) {
  const groupId = draftGroupIds.value[userId] || ''
  if (!groupId) return 'No group'
  return sidebarStore.groups.find((group) => group.id === groupId)?.name || 'No group'
}

function defaultGroupId() {
  return (
    sidebarStore.groups.find((group) => group.name === 'Standard User')?.id ||
    sidebarStore.groups[0]?.id ||
    ''
  )
}

function resetFieldErrors() {
  fieldErrors.username = ''
  fieldErrors.firstName = ''
  fieldErrors.lastName = ''
  fieldErrors.email = ''
  fieldErrors.password = ''
  fieldErrors.confirmPassword = ''
  fieldErrors.groupId = ''
  formError.value = ''
}

function resetUserForm() {
  userForm.username = ''
  userForm.firstName = ''
  userForm.lastName = ''
  userForm.email = ''
  userForm.phone = ''
  userForm.role = 'user'
  userForm.groupId = defaultGroupId()
  userForm.password = ''
  userForm.confirmPassword = ''
  resetFieldErrors()
}

function syncUserDrafts(preserveDirty = false) {
  const previous = { ...draftGroupIds.value }
  const next: Record<string, string> = {}
  for (const user of sidebarStore.users) {
    const original = user.groupId || ''
    const pending = previous[user.id]
    if (preserveDirty && pending !== undefined && pending !== original) {
      next[user.id] = pending
    } else {
      next[user.id] = original
    }
  }
  draftGroupIds.value = next
}

function applySelectedGroup(groupId: string) {
  selectedGroupId.value = groupId
  const group = sidebarStore.groups.find((item) => item.id === groupId)
  draftMenuIds.value = [...(group?.menuIds || [])]
}

function selectGroup(groupId: string) {
  if (groupId === selectedGroupId.value) return
  if (menusDirty.value) {
    setMessage('Save or undo sidebar access changes before switching groups.', 'warn')
    return
  }
  applySelectedGroup(groupId)
  message.value = ''
}

function toggleMenu(menuId: string) {
  if (draftMenuIds.value.includes(menuId)) {
    draftMenuIds.value = draftMenuIds.value.filter((id) => id !== menuId)
  } else {
    draftMenuIds.value = [...draftMenuIds.value, menuId]
  }
}

function undoMenus() {
  draftMenuIds.value = [...(selectedGroup.value?.menuIds || [])]
  message.value = ''
}

function setDraftGroup(userId: string, groupId: string) {
  draftGroupIds.value = { ...draftGroupIds.value, [userId]: groupId }
}

function undoUserAssignments() {
  syncUserDrafts()
  message.value = ''
}

function openCreateUser() {
  formMode.value = 'create'
  editingUserId.value = ''
  resetUserForm()
  message.value = ''
}

function resetPasswordForm() {
  passwordForm.newPassword = ''
  passwordForm.confirmPassword = ''
  passwordFieldErrors.newPassword = ''
  passwordFieldErrors.confirmPassword = ''
  passwordError.value = ''
}

function openPasswordModal(user: MaintenanceUser) {
  if (!auth.isAdmin) return
  passwordTarget.value = user
  resetPasswordForm()
  message.value = ''
}

function closePasswordModal() {
  if (sidebarStore.isSaving || confirmKind.value) return
  passwordTarget.value = null
  resetPasswordForm()
}

function validatePasswordForm() {
  passwordFieldErrors.newPassword = ''
  passwordFieldErrors.confirmPassword = ''
  passwordError.value = ''

  if (!passwordForm.newPassword) passwordFieldErrors.newPassword = 'New password is required.'
  else if (passwordForm.newPassword.length < 8) {
    passwordFieldErrors.newPassword = 'Password must be at least 8 characters.'
  }

  if (!passwordForm.confirmPassword) {
    passwordFieldErrors.confirmPassword = 'Please re-enter the new password.'
  } else if (passwordForm.confirmPassword !== passwordForm.newPassword) {
    passwordFieldErrors.confirmPassword = 'Password confirmation does not match.'
  }

  return !passwordFieldErrors.newPassword && !passwordFieldErrors.confirmPassword
}

function requestResetPassword() {
  if (!auth.isAdmin || !passwordTarget.value) return
  if (!validatePasswordForm()) {
    passwordError.value = 'Please fix the highlighted fields before saving.'
    return
  }
  openConfirm('reset-password')
}

function openEditUser(user: MaintenanceUser) {
  formMode.value = 'edit'
  editingUserId.value = user.id
  userForm.username = user.username
  userForm.firstName = user.firstName
  userForm.lastName = user.lastName
  userForm.email = user.email
  userForm.phone = user.phone
  userForm.role = user.role === 'admin' ? 'admin' : 'user'
  userForm.groupId = user.role === 'admin' ? '' : user.groupId || defaultGroupId()
  userForm.password = ''
  userForm.confirmPassword = ''
  resetFieldErrors()
  message.value = ''
}

function closeUserForm() {
  if (sidebarStore.isSaving) return
  formMode.value = null
  editingUserId.value = ''
  resetUserForm()
}

function validateUserForm() {
  resetFieldErrors()
  const username = userForm.username.trim()
  const email = userForm.email.trim()
  const passwordRequired = formMode.value === 'create' || Boolean(userForm.password || userForm.confirmPassword)

  if (!username) fieldErrors.username = 'Username is required.'
  else if (username.length < 3) fieldErrors.username = 'Username must be at least 3 characters.'
  else if (!/^[a-zA-Z0-9_-]+$/.test(username)) {
    fieldErrors.username = 'Username may only contain letters, numbers, dashes, and underscores.'
  }

  if (!userForm.firstName.trim()) fieldErrors.firstName = 'First name is required.'
  if (!userForm.lastName.trim()) fieldErrors.lastName = 'Last name is required.'

  if (!email) fieldErrors.email = 'Email is required.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fieldErrors.email = 'Please enter a valid email address.'

  if (passwordRequired) {
    if (!userForm.password) fieldErrors.password = 'Password is required.'
    else if (userForm.password.length < 8) fieldErrors.password = 'Password must be at least 8 characters.'
    if (!userForm.confirmPassword) fieldErrors.confirmPassword = 'Please confirm the password.'
    else if (userForm.confirmPassword !== userForm.password) {
      fieldErrors.confirmPassword = 'Password confirmation does not match.'
    }
  }

  if (userForm.role === 'user' && !userForm.groupId) {
    fieldErrors.groupId = 'Select a user group.'
  }

  return !Object.values(fieldErrors).some(Boolean)
}

function openConfirm(kind: ConfirmKind) {
  confirmKind.value = kind
}

function closeConfirm() {
  if (sidebarStore.isSaving) return
  confirmKind.value = null
}

function requestCreateGroup() {
  groupNameError.value = ''
  message.value = ''
  const name = newGroupName.value.trim()
  if (!name) {
    groupNameError.value = 'Group name is required.'
    setMessage('Please fix the highlighted fields before saving.', 'error')
    return
  }
  if (name.length < 2) {
    groupNameError.value = 'Group name must be at least 2 characters.'
    setMessage('Please fix the highlighted fields before saving.', 'error')
    return
  }
  const duplicate = sidebarStore.groups.some(
    (group) => group.name.trim().toLowerCase() === name.toLowerCase(),
  )
  if (duplicate) {
    groupNameError.value = 'A group with this name already exists.'
    setMessage('Please fix the highlighted fields before saving.', 'error')
    return
  }
  openConfirm('create-group')
}

function requestSaveMenus() {
  message.value = ''
  if (!selectedGroupId.value || !selectedGroup.value) {
    setMessage('Select a user group before saving sidebar access.', 'error')
    return
  }
  if (!menusDirty.value) {
    setMessage('No sidebar access changes to save.', 'warn')
    return
  }
  openConfirm('save-menus')
}

function requestSaveUsers() {
  message.value = ''
  if (!sidebarStore.users.length) {
    setMessage('There are no users to update.', 'error')
    return
  }
  if (!usersDirty.value) {
    setMessage('No user assignment changes to save.', 'warn')
    return
  }
  openConfirm('save-users')
}

function requestSaveUser() {
  message.value = ''
  if (!validateUserForm()) {
    formError.value = 'Please fix the highlighted fields before saving.'
    return
  }
  openConfirm('save-user')
}

function requestDeleteUser(user: MaintenanceUser) {
  if (user.id === auth.user?.id) {
    setMessage('You cannot delete your own account.', 'error')
    return
  }
  deleteTarget.value = user
  openConfirm('delete-user')
}

async function executeConfirm() {
  if (!confirmKind.value || sidebarStore.isSaving) return
  const kind = confirmKind.value
  try {
    if (kind === 'create-group') {
      await sidebarStore.createGroup({
        name: newGroupName.value.trim(),
        description: newGroupDescription.value.trim(),
        menuIds: [],
      })
      newGroupName.value = ''
      newGroupDescription.value = ''
      groupNameError.value = ''
      syncUserDrafts(true)
      const lastGroup = sidebarStore.groups[sidebarStore.groups.length - 1]
      if (lastGroup) applySelectedGroup(lastGroup.id)
      setMessage('User group created.')
    } else if (kind === 'save-menus') {
      await sidebarStore.syncGroupMenus(selectedGroupId.value, draftMenuIds.value)
      syncUserDrafts(true)
      applySelectedGroup(selectedGroupId.value)
      setMessage('Sidebar access saved for this group.')
    } else if (kind === 'save-users') {
      await sidebarStore.assignUserGroups(
        changedUsers.value.map((user) => ({
          userId: user.id,
          groupId: draftGroupIds.value[user.id] || null,
        })),
      )
      syncUserDrafts()
      if (selectedGroupId.value) applySelectedGroup(selectedGroupId.value)
      setMessage('User group assignments saved.')
    } else if (kind === 'save-user') {
      const payload = {
        username: userForm.username.trim(),
        firstName: userForm.firstName.trim(),
        lastName: userForm.lastName.trim(),
        email: userForm.email.trim(),
        phone: userForm.phone.trim(),
        role: userForm.role,
        groupId: userForm.role === 'admin' ? null : userForm.groupId,
        password: userForm.password,
        passwordConfirmation: userForm.confirmPassword,
      }
      if (formMode.value === 'edit' && editingUserId.value) {
        await sidebarStore.updateUser(editingUserId.value, payload)
        setMessage('User updated.')
      } else {
        await sidebarStore.createUser(payload)
        setMessage('User created.')
      }
      syncUserDrafts(true)
      closeUserForm()
    } else if (kind === 'delete-user' && deleteTarget.value) {
      await sidebarStore.deleteUser(deleteTarget.value.id)
      syncUserDrafts()
      if (editingUserId.value === deleteTarget.value.id) closeUserForm()
      setMessage('User deleted.')
      deleteTarget.value = null
    } else if (kind === 'reset-password' && passwordTarget.value) {
      const targetId = passwordTarget.value.id
      const targetName = passwordTarget.value.name || passwordTarget.value.username
      await sidebarStore.resetUserPassword(
        targetId,
        passwordForm.newPassword,
        passwordForm.confirmPassword,
        targetId !== auth.user?.id,
      )
      passwordTarget.value = null
      resetPasswordForm()
      if (targetId === auth.user?.id) {
        setMessage('Password updated. Please sign in again.')
        auth.logout()
        await router.replace({ name: 'login' })
        confirmKind.value = null
        return
      }
      setMessage(`Password updated for ${targetName}.`)
    }
    confirmKind.value = null
  } catch (error) {
    confirmKind.value = null
    const text = error instanceof Error ? error.message : 'Unable to save changes.'
    if (kind === 'save-user') formError.value = text
    if (kind === 'reset-password') passwordError.value = text
    setMessage(text, 'error')
  }
}

function onOverlayKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  if (confirmKind.value) {
    closeConfirm()
    return
  }
  closePasswordModal()
}

watch(
  () => userForm.role,
  (role) => {
    if (role === 'admin') userForm.groupId = ''
    else if (!userForm.groupId) userForm.groupId = defaultGroupId()
  },
)

watch(confirmKind, async (kind) => {
  if (kind) {
    document.body.style.overflow = 'hidden'
    await nextTick()
    confirmCancelBtn.value?.focus()
  } else {
    document.body.style.overflow = passwordTarget.value ? 'hidden' : ''
  }
})

watch(passwordTarget, (user) => {
  if (user) document.body.style.overflow = 'hidden'
  else if (!confirmKind.value) document.body.style.overflow = ''
})

onMounted(async () => {
  window.addEventListener('keydown', onOverlayKeydown)
  if (!auth.isAdmin) {
    await router.replace({ name: 'dashboard' })
    return
  }
  await sidebarStore.fetchMaintenanceData()
  syncUserDrafts()
  const firstGroup = sidebarStore.groups[0]
  if (firstGroup) applySelectedGroup(firstGroup.id)
})

onUnmounted(() => {
  document.body.style.overflow = ''
  window.removeEventListener('keydown', onOverlayKeydown)
})
</script>

<template>
  <main class="page">
    <header class="page__header">
      <div>
        <h1>Maintenance</h1>
        <p>Manage user accounts, groups, and sidebar access from dedicated tables.</p>
      </div>
      <button v-if="activeTab === 'users'" type="button" class="btn" @click="openCreateUser">
        Add user
      </button>
    </header>

    <div class="tabs" role="tablist" aria-label="Maintenance sections">
      <button
        type="button"
        class="tab"
        role="tab"
        :aria-selected="activeTab === 'users'"
        :class="{ 'tab--active': activeTab === 'users' }"
        @click="activeTab = 'users'"
      >
        Users
      </button>
      <button
        type="button"
        class="tab"
        role="tab"
        :aria-selected="activeTab === 'access'"
        :class="{ 'tab--active': activeTab === 'access' }"
        @click="activeTab = 'access'"
      >
        Groups & access
      </button>
    </div>

    <p v-if="message" class="banner" :class="`banner--${messageTone}`" role="status">{{ message }}</p>
    <p v-if="sidebarStore.error" class="banner banner--error">{{ sidebarStore.error }}</p>
    <p v-if="sidebarStore.isLoading" class="muted">Loading maintenance data…</p>

    <section v-if="activeTab === 'users'" class="stack">
      <section v-if="formMode" class="panel">
        <div class="panel__head">
          <h2>{{ formTitle }}</h2>
          <button type="button" class="btn btn--ghost" :disabled="sidebarStore.isSaving" @click="closeUserForm">
            Close
          </button>
        </div>
        <p v-if="formError" class="banner banner--error" role="alert">{{ formError }}</p>
        <form class="user-form" @submit.prevent="requestSaveUser">
          <label>
            Username
            <input
              v-model="userForm.username"
              type="text"
              maxlength="50"
              autocomplete="off"
              :aria-invalid="Boolean(fieldErrors.username)"
            />
            <small v-if="fieldErrors.username" class="field-error">{{ fieldErrors.username }}</small>
          </label>
          <label>
            Email
            <input
              v-model="userForm.email"
              type="email"
              maxlength="255"
              autocomplete="off"
              :aria-invalid="Boolean(fieldErrors.email)"
            />
            <small v-if="fieldErrors.email" class="field-error">{{ fieldErrors.email }}</small>
          </label>
          <label>
            First name
            <input
              v-model="userForm.firstName"
              type="text"
              maxlength="255"
              :aria-invalid="Boolean(fieldErrors.firstName)"
            />
            <small v-if="fieldErrors.firstName" class="field-error">{{ fieldErrors.firstName }}</small>
          </label>
          <label>
            Last name
            <input
              v-model="userForm.lastName"
              type="text"
              maxlength="255"
              :aria-invalid="Boolean(fieldErrors.lastName)"
            />
            <small v-if="fieldErrors.lastName" class="field-error">{{ fieldErrors.lastName }}</small>
          </label>
          <label>
            Contact number
            <input v-model="userForm.phone" type="text" maxlength="30" placeholder="Optional" />
          </label>
          <label>
            Role
            <select v-model="userForm.role">
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <label>
            User group
            <select
              v-model="userForm.groupId"
              :disabled="userForm.role === 'admin'"
              :aria-invalid="Boolean(fieldErrors.groupId)"
            >
              <option value="">{{ userForm.role === 'admin' ? 'Not applicable' : 'Select a group' }}</option>
              <option v-for="group in sidebarStore.groups" :key="group.id" :value="group.id">
                {{ group.name }}
              </option>
            </select>
            <small v-if="fieldErrors.groupId" class="field-error">{{ fieldErrors.groupId }}</small>
          </label>
          <label>
            {{ formMode === 'edit' ? 'New password' : 'Password' }}
            <input
              v-model="userForm.password"
              type="password"
              autocomplete="new-password"
              :placeholder="formMode === 'edit' ? 'Leave blank to keep current password' : ''"
              :aria-invalid="Boolean(fieldErrors.password)"
            />
            <small v-if="fieldErrors.password" class="field-error">{{ fieldErrors.password }}</small>
          </label>
          <label>
            Confirm password
            <input
              v-model="userForm.confirmPassword"
              type="password"
              autocomplete="new-password"
              :aria-invalid="Boolean(fieldErrors.confirmPassword)"
            />
            <small v-if="fieldErrors.confirmPassword" class="field-error">{{ fieldErrors.confirmPassword }}</small>
          </label>
          <div class="panel__actions user-form__actions">
            <button type="button" class="btn btn--ghost" :disabled="sidebarStore.isSaving" @click="closeUserForm">
              Cancel
            </button>
            <button type="submit" class="btn" :disabled="sidebarStore.isSaving">
              {{ formMode === 'edit' ? 'Save user' : 'Create user' }}
            </button>
          </div>
        </form>
      </section>

      <section class="panel">
        <div class="panel__head panel__head--wrap">
          <div>
            <h2>Users</h2>
            <p class="muted">Click a name to reset that user’s password. Edit and Delete stay in Actions.</p>
          </div>
          <span class="count">{{ filteredUsers.length }} shown</span>
        </div>

        <label class="search">
          Search users
          <input v-model="userSearch" type="search" placeholder="Name, username, email, role, or group" />
        </label>

        <EmptyState
          v-if="!sidebarStore.users.length && !sidebarStore.isLoading"
          title="No users yet"
          message="Add the first account to start managing users."
        />

        <EmptyState
          v-else-if="sidebarStore.users.length && !filteredUsers.length"
          title="No matching users"
          message="Try a different name, username, email, role, or group."
        />

        <div v-else class="table-wrap">
          <table class="users-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Username</th>
                <th>Email</th>
                <th>Role</th>
                <th>Group</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="user in filteredUsers" :key="user.id">
                <td>
                  <button
                    type="button"
                    class="name-link"
                    @click="openPasswordModal(user)"
                  >
                    {{ user.name || 'Unnamed user' }}
                  </button>
                  <small v-if="user.phone">{{ user.phone }}</small>
                </td>
                <td>{{ user.username || '—' }}</td>
                <td>{{ user.email || '—' }}</td>
                <td>
                  <span class="role" :class="{ 'role--admin': user.role === 'admin' }">
                    {{ user.role === 'admin' ? 'Admin' : 'User' }}
                  </span>
                </td>
                <td>{{ groupLabel(user) }}</td>
                <td>
                  <div class="row-actions">
                    <button type="button" class="btn btn--ghost btn--small" @click="openEditUser(user)">
                      Edit
                    </button>
                    <button
                      type="button"
                      class="btn btn--danger btn--small"
                      :disabled="user.id === auth.user?.id || sidebarStore.isSaving"
                      @click="requestDeleteUser(user)"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </section>

    <section v-else class="grid">
      <aside class="panel">
        <div class="panel__head">
          <h2>User groups</h2>
          <span class="count">{{ sidebarStore.groups.length }}</span>
        </div>
        <p v-if="!sidebarStore.groups.length && !sidebarStore.isLoading" class="muted">
          No user groups yet. Create one to start assigning access.
        </p>
        <ul v-else class="group-list">
          <li v-for="group in sidebarStore.groups" :key="group.id">
            <button
              type="button"
              class="group-item"
              :class="{ 'group-item--active': group.id === selectedGroupId }"
              @click="selectGroup(group.id)"
            >
              <strong>{{ group.name }}</strong>
              <span>{{ group.userCount }} users</span>
            </button>
          </li>
        </ul>

        <form class="create" @submit.prevent="requestCreateGroup">
          <h3>Create group</h3>
          <label>
            Group name
            <input
              v-model="newGroupName"
              type="text"
              maxlength="80"
              placeholder="e.g. Finance officers"
              :aria-invalid="Boolean(groupNameError)"
              :aria-describedby="groupNameError ? 'group-name-error' : undefined"
              @input="groupNameError = ''"
            />
          </label>
          <p v-if="groupNameError" id="group-name-error" class="field-error">{{ groupNameError }}</p>
          <label>
            Description
            <input v-model="newGroupDescription" type="text" maxlength="160" placeholder="Optional" />
          </label>
          <button type="submit" class="btn" :disabled="sidebarStore.isSaving">Create group</button>
        </form>
      </aside>

      <section class="panel">
        <div class="panel__head">
          <h2>Sidebar access</h2>
          <span v-if="menusDirty" class="pill">Unsaved</span>
        </div>
        <p v-if="!selectedGroup" class="muted">Select a group to tick the pages it can see.</p>
        <template v-else>
          <p class="muted">
            Tick menus for <strong>{{ selectedGroup.name }}</strong>. Users in this group only see
            checked pages.
          </p>
          <div class="checks">
            <label v-for="menu in sidebarStore.availableMenus" :key="menu.id" class="check">
              <input
                type="checkbox"
                :checked="draftMenuIds.includes(menu.id)"
                @change="toggleMenu(menu.id)"
              />
              <span>{{ menu.icon }} {{ menu.label }}</span>
            </label>
          </div>
          <div class="panel__actions">
            <button
              type="button"
              class="btn btn--ghost"
              :disabled="!menusDirty || sidebarStore.isSaving"
              @click="undoMenus"
            >
              Undo
            </button>
            <button type="button" class="btn" :disabled="sidebarStore.isSaving" @click="requestSaveMenus">
              Save sidebar access
            </button>
          </div>
        </template>
      </section>

      <section class="panel panel--wide">
        <div class="panel__head panel__head--wrap">
          <div>
            <h2>Assign users to groups</h2>
            <p class="muted">Admins keep full sidebar access and stay unassigned.</p>
          </div>
          <span v-if="usersDirty" class="pill">{{ changedUsers.length }} unsaved</span>
        </div>

        <div class="toolbar">
          <p class="muted">Change a group, then save. Assignments are no longer applied immediately.</p>
          <div class="toolbar__actions">
            <button
              type="button"
              class="btn btn--ghost"
              :disabled="!usersDirty || sidebarStore.isSaving"
              @click="undoUserAssignments"
            >
              Undo
            </button>
            <button type="button" class="btn" :disabled="sidebarStore.isSaving" @click="requestSaveUsers">
              Save assignments
            </button>
          </div>
        </div>

        <div class="table-wrap">
          <table class="users-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Role</th>
                <th>Current group</th>
                <th>Assigned group</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="user in sidebarStore.users"
                :key="user.id"
                :class="{
                  'is-dirty':
                    user.role !== 'admin' && (draftGroupIds[user.id] ?? '') !== (user.groupId || ''),
                }"
              >
                <td>
                  <strong>{{ user.name || user.username || 'Unnamed user' }}</strong>
                  <small v-if="user.username">{{ user.username }}</small>
                </td>
                <td>{{ user.email || '—' }}</td>
                <td>
                  <span class="role" :class="{ 'role--admin': user.role === 'admin' }">
                    {{ user.role === 'admin' ? 'Admin' : 'User' }}
                  </span>
                </td>
                <td>{{ groupLabel(user) }}</td>
                <td>
                  <span v-if="user.role === 'admin'" class="muted">Always full access</span>
                  <select
                    v-else
                    :value="draftGroupIds[user.id] ?? ''"
                    :disabled="sidebarStore.isSaving"
                    :aria-label="`Assigned group for ${user.name || user.email}`"
                    @change="setDraftGroup(user.id, ($event.target as HTMLSelectElement).value)"
                  >
                    <option value="">No group</option>
                    <option v-for="group in sidebarStore.groups" :key="group.id" :value="group.id">
                      {{ group.name }}
                    </option>
                  </select>
                  <small
                    v-if="
                      user.role !== 'admin' && (draftGroupIds[user.id] ?? '') !== (user.groupId || '')
                    "
                  >
                    Will change to {{ draftGroupName(user.id) }}
                  </small>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </section>

    <div
      v-if="passwordTarget && auth.isAdmin"
      class="modal-overlay"
      @click.self="closePasswordModal"
    >
      <div
        class="modal modal--password"
        role="dialog"
        aria-modal="true"
        aria-labelledby="password-modal-title"
      >
        <h2 id="password-modal-title">{{ passwordTarget.name || passwordTarget.username }}</h2>
        <p class="muted">Admin password reset for {{ passwordTarget.username || passwordTarget.email }}.</p>
        <p v-if="passwordError" class="banner banner--error" role="alert">{{ passwordError }}</p>
        <form class="password-form" @submit.prevent="requestResetPassword">
          <p class="password-note">
            Current password cannot be displayed. Passwords are stored hashed, so only a new password can be set here.
          </p>
          <label>
            New password
            <input
              v-model="passwordForm.newPassword"
              type="password"
              autocomplete="new-password"
              :aria-invalid="Boolean(passwordFieldErrors.newPassword)"
            />
            <small v-if="passwordFieldErrors.newPassword" class="field-error">
              {{ passwordFieldErrors.newPassword }}
            </small>
          </label>
          <label>
            Re-enter new password
            <input
              v-model="passwordForm.confirmPassword"
              type="password"
              autocomplete="new-password"
              :aria-invalid="Boolean(passwordFieldErrors.confirmPassword)"
            />
            <small v-if="passwordFieldErrors.confirmPassword" class="field-error">
              {{ passwordFieldErrors.confirmPassword }}
            </small>
          </label>
          <div class="modal__actions">
            <button
              type="button"
              class="btn btn--ghost"
              :disabled="sidebarStore.isSaving"
              @click="closePasswordModal"
            >
              Cancel
            </button>
            <button type="submit" class="btn" :disabled="sidebarStore.isSaving">Update password</button>
          </div>
        </form>
      </div>
    </div>

    <div v-if="confirmKind" class="modal-overlay modal-overlay--confirm" @click.self="closeConfirm">
      <div
        class="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-confirm-title"
        aria-describedby="save-confirm-message"
      >
        <h2 id="save-confirm-title">{{ confirmTitle }}</h2>
        <p id="save-confirm-message">{{ confirmMessage }}</p>
        <div class="modal__actions">
          <button
            ref="confirmCancelBtn"
            type="button"
            class="btn btn--ghost"
            :disabled="sidebarStore.isSaving"
            @click="closeConfirm"
          >
            Cancel
          </button>
          <button
            type="button"
            class="btn"
            :class="{ 'btn--danger': confirmKind === 'delete-user' }"
            :disabled="sidebarStore.isSaving"
            @click="executeConfirm"
          >
            {{ confirmActionLabel }}
          </button>
        </div>
      </div>
    </div>
  </main>
</template>

<style scoped>
.page {
  --ss-ink: #10231c;
  --ss-muted: #4d6359;
  --ss-accent: #0f7a5a;
  --ss-accent-deep: #0a5c44;
  --ss-line: rgba(16, 35, 28, 0.1);
  --ss-surface: #fffdf9;

  padding: 1.25rem;
  display: grid;
  gap: 1rem;
  color: var(--ss-ink);
  font-family: 'Manrope', sans-serif;
}

.page__header {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  align-items: end;
}

.page__header h1 {
  margin: 0;
  font-family: 'Fraunces', serif;
  font-size: 1.8rem;
}

.page__header p,
.muted {
  color: var(--ss-muted);
}

.tabs {
  display: flex;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.tab {
  border: 1px solid var(--ss-line);
  background: #fff;
  color: var(--ss-ink);
  border-radius: 999px;
  padding: 0.5rem 0.9rem;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.tab--active {
  border-color: var(--ss-accent);
  background: rgba(15, 122, 90, 0.1);
  color: var(--ss-accent-deep);
}

.banner {
  margin: 0;
  padding: 0.75rem 0.9rem;
  border-radius: 0.7rem;
  background: rgba(15, 122, 90, 0.1);
}

.banner--success {
  background: rgba(15, 122, 90, 0.1);
}

.banner--warn {
  background: rgba(180, 120, 16, 0.12);
  color: #8a5a00;
}

.banner--error {
  background: rgba(180, 35, 24, 0.08);
  color: #b42318;
}

.stack,
.grid {
  display: grid;
  gap: 1rem;
}

.panel {
  background: var(--ss-surface);
  border: 1px solid var(--ss-line);
  border-radius: 1rem;
  padding: 1rem;
  display: grid;
  gap: 0.85rem;
}

.panel h2,
.panel h3,
.page__header p,
.panel p {
  margin: 0;
}

.panel__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
}

.panel__head--wrap {
  align-items: start;
  flex-wrap: wrap;
}

.panel__actions,
.toolbar__actions,
.row-actions {
  display: flex;
  gap: 0.55rem;
  flex-wrap: wrap;
}

.count,
.pill {
  border-radius: 999px;
  padding: 0.2rem 0.55rem;
  font-size: 0.75rem;
  font-weight: 700;
}

.count {
  background: rgba(16, 35, 28, 0.06);
  color: var(--ss-muted);
}

.pill {
  background: rgba(15, 122, 90, 0.12);
  color: var(--ss-accent-deep);
}

.group-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.45rem;
}

.group-item {
  width: 100%;
  border: 1px solid var(--ss-line);
  border-radius: 0.7rem;
  background: #fff;
  padding: 0.7rem 0.8rem;
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  cursor: pointer;
  font: inherit;
}

.group-item--active {
  border-color: var(--ss-accent);
  box-shadow: 0 0 0 2px rgba(15, 122, 90, 0.12);
}

.create,
.user-form {
  display: grid;
  gap: 0.75rem;
}

.user-form {
  grid-template-columns: 1fr;
}

.create label,
.search,
.user-form label {
  display: grid;
  gap: 0.3rem;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--ss-muted);
}

.create input,
.search input,
.user-form input,
.user-form select,
.users-table select {
  border: 1px solid var(--ss-line);
  border-radius: 0.65rem;
  padding: 0.65rem 0.75rem;
  font: inherit;
  font-weight: 500;
  color: var(--ss-ink);
  background: #fff;
}

.field-error {
  margin: 0;
  color: #b42318;
  font-size: 0.82rem;
  font-weight: 600;
}

.user-form__actions {
  grid-column: 1 / -1;
}

.checks {
  display: grid;
  gap: 0.45rem;
}

.check {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  cursor: pointer;
}

.btn {
  border: 0;
  border-radius: 0.75rem;
  padding: 0.75rem 1rem;
  background: linear-gradient(135deg, var(--ss-accent), var(--ss-accent-deep));
  color: #fff;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  justify-self: start;
}

.btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn--ghost {
  background: #fff;
  color: var(--ss-ink);
  border: 1px solid var(--ss-line);
}

.btn--danger {
  background: #b42318;
}

.btn--small {
  padding: 0.45rem 0.7rem;
  font-size: 0.82rem;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  gap: 0.85rem;
  flex-wrap: wrap;
  align-items: end;
}

.search {
  min-width: min(100%, 18rem);
}

.table-wrap {
  overflow-x: auto;
  border: 1px solid var(--ss-line);
  border-radius: 0.85rem;
  background: #fff;
}

.users-table {
  width: 100%;
  min-width: 680px;
  border-collapse: collapse;
}

.users-table th,
.users-table td {
  text-align: left;
  padding: 0.8rem 0.9rem;
  border-bottom: 1px solid var(--ss-line);
  vertical-align: middle;
}

.users-table th:first-child,
.users-table td:first-child {
  position: sticky;
  left: 0;
  background: #fff;
  z-index: 1;
}

.users-table th:first-child {
  background: #f7f5f1;
}

.users-table tr.is-dirty td:first-child {
  background: #eef7f3;
}

.row-actions {
  white-space: nowrap;
}

.name-link {
  border: 0;
  padding: 0;
  background: none;
  color: var(--ss-accent-deep);
  font: inherit;
  font-weight: 700;
  text-align: left;
  text-decoration: underline;
  text-underline-offset: 0.15em;
  cursor: pointer;
}

.name-link:hover,
.name-link:focus-visible {
  color: var(--ss-accent);
}

.users-table th {
  font-size: 0.75rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--ss-muted);
  background: rgba(16, 35, 28, 0.03);
}

.users-table tbody tr:last-child td {
  border-bottom: 0;
}

.users-table small {
  display: block;
  margin-top: 0.2rem;
  color: var(--ss-muted);
  font-weight: 500;
}

.users-table tr.is-dirty td {
  background: rgba(15, 122, 90, 0.06);
}

.role {
  display: inline-flex;
  border-radius: 999px;
  padding: 0.18rem 0.55rem;
  font-size: 0.75rem;
  font-weight: 700;
  background: rgba(16, 35, 28, 0.06);
}

.role--admin {
  background: rgba(15, 122, 90, 0.12);
  color: var(--ss-accent-deep);
}

.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: grid;
  place-items: center;
  padding: 1.25rem;
  overflow: auto;
  background: rgba(16, 35, 28, 0.45);
  backdrop-filter: blur(4px);
}

.modal-overlay--confirm {
  z-index: 90;
}

.modal--password {
  width: min(100%, 28rem);
}

.password-form {
  display: grid;
  gap: 0.75rem;
  margin-top: 0.9rem;
}

.password-form label {
  display: grid;
  gap: 0.3rem;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--ss-muted);
}

.password-form input {
  border: 1px solid var(--ss-line);
  border-radius: 0.65rem;
  padding: 0.65rem 0.75rem;
  font: inherit;
  font-weight: 500;
  color: var(--ss-ink);
  background: #fff;
}

.password-form small {
  font-weight: 500;
}

.password-note {
  margin: 0;
  color: var(--ss-muted);
  font-size: 0.88rem;
  line-height: 1.45;
}

.modal {
  width: min(100%, 26rem);
  max-height: min(90vh, 40rem);
  overflow: auto;
  border: 1px solid var(--ss-line);
  border-radius: 1rem;
  background: var(--ss-surface);
  padding: 1.25rem 1.2rem 1.15rem;
  box-shadow: 0 18px 48px rgba(16, 35, 28, 0.18);
}

.modal h2 {
  margin: 0 0 0.55rem;
  font-family: 'Fraunces', serif;
  font-size: 1.25rem;
}

.modal p {
  margin: 0;
  color: var(--ss-muted);
  font-size: 0.95rem;
  line-height: 1.45;
}

.modal__actions {
  display: flex;
  justify-content: end;
  gap: 0.6rem;
  flex-wrap: wrap;
  margin-top: 1.2rem;
}

@media (min-width: 760px) {
  .user-form {
    grid-template-columns: 1fr 1fr;
  }
}

@media (min-width: 960px) {
  .grid {
    grid-template-columns: 0.9fr 1.1fr;
  }

  .panel--wide {
    grid-column: 1 / -1;
  }
}
</style>
