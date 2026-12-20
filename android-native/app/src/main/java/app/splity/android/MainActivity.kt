package app.splity.android

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.People
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import app.splity.android.data.model.ExpenseDetailDto
import app.splity.android.ui.components.LoadingScreen
import app.splity.android.ui.components.SplityCard
import app.splity.android.ui.components.groupTypeIcon
import app.splity.android.ui.screens.AccountScreen
import app.splity.android.ui.screens.ActivityScreen
import app.splity.android.ui.screens.AuthScreen
import app.splity.android.ui.screens.CreateOrEditGroupScreen
import app.splity.android.ui.screens.ExpenseDetailBottomSheet
import app.splity.android.ui.screens.ExpenseFormScreen
import app.splity.android.ui.screens.FriendDetailScreen
import app.splity.android.ui.screens.FriendsScreen
import app.splity.android.ui.screens.GroupDetailScreen
import app.splity.android.ui.screens.HomeScreen
import app.splity.android.ui.theme.SplityTheme
import app.splity.android.ui.viewmodel.GroupDetailViewModel
import app.splity.android.ui.viewmodel.MainViewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val app = application as SplityApp
        setContent {
            val mainVm: MainViewModel = viewModel(
                factory = MainViewModel.Factory(app.sessionStore, app.authClient, app.apiClient),
            )
            val themeMode by mainVm.themeMode.collectAsState()
            SplityTheme(themeMode = themeMode) {
                SplityRoot(mainVm = mainVm)
            }
        }
    }
}

private enum class BottomTab(
    val route: String,
    val label: String,
    val icon: androidx.compose.ui.graphics.vector.ImageVector,
) {
    GROUPS("groups", "Groups", Icons.Rounded.Groups),
    FRIENDS("friends", "Friends", Icons.Rounded.People),
    ACTIVITY("activity", "Activity", Icons.Rounded.History),
    ACCOUNT("account", "Account", Icons.Rounded.Person),
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun SplityRoot(mainVm: MainViewModel) {
    val session by mainVm.session.collectAsState()
    val uiState by mainVm.uiState.collectAsState()
    val themeMode by mainVm.themeMode.collectAsState()
    val savedUpiMap by mainVm.savedUpiMap.collectAsState()

    val snackbarHostState = remember { SnackbarHostState() }
    LaunchedEffect(uiState.toastMessage) {
        val msg = uiState.toastMessage
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
            mainVm.clearToast()
        }
    }

    if (uiState.isCheckingAuth) {
        LoadingScreen("Starting Splitsy...")
        return
    }

    if (session == null) {
        Scaffold(snackbarHost = { SnackbarHost(snackbarHostState) }) { padding ->
            Box(modifier = Modifier.padding(padding)) {
                AuthScreen(
                    isBusy = uiState.isAuthBusy,
                    error = uiState.authError,
                    infoMessage = uiState.authInfo,
                    onSignIn = { identifier, pwd -> mainVm.signIn(identifier, pwd) },
                    onSignUp = { name, email, phone, pwd -> mainVm.signUp(name, email, phone, pwd) },
                    onMagicLink = { identifier -> mainVm.sendMagicLink(identifier) },
                    onClearFeedback = { mainVm.clearAuthFeedback() },
                )
            }
        }
        return
    }

    if (uiState.isBootstrapping && uiState.groups.isEmpty()) {
        LoadingScreen("Syncing your groups...")
        return
    }

    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = backStackEntry?.destination?.route
    val showBottomBar = currentRoute in BottomTab.entries.map { it.route }

    var showAddFriendSheet by remember { mutableStateOf(false) }
    var showQuickSplitPicker by remember { mutableStateOf(false) }

    val groupVm: GroupDetailViewModel = viewModel(
        factory = GroupDetailViewModel.Factory(mainVm.apiClient),
    )
    val groupState by groupVm.uiState.collectAsState()
    var editingExpense by remember { mutableStateOf<ExpenseDetailDto?>(null) }
    var expenseFormError by remember { mutableStateOf<String?>(null) }
    var showExpenseDetailSheet by remember { mutableStateOf(false) }

    Scaffold(
        snackbarHost = { SnackbarHost(snackbarHostState) },
        bottomBar = {
            if (showBottomBar) {
                NavigationBar(
                    containerColor = MaterialTheme.colorScheme.surface,
                    tonalElevation = 3.dp,
                ) {
                    BottomTab.entries.forEach { tab ->
                        NavigationBarItem(
                            selected = currentRoute == tab.route,
                            onClick = {
                                if (currentRoute != tab.route) {
                                    navController.navigate(tab.route) {
                                        popUpTo("groups") { saveState = true }
                                        launchSingleTop = true
                                        restoreState = true
                                    }
                                }
                            },
                            icon = { Icon(tab.icon, contentDescription = tab.label) },
                            label = { Text(tab.label) },
                        )
                    }
                }
            }
        },
        floatingActionButton = {
            if (currentRoute == BottomTab.GROUPS.route) {
                FloatingActionButton(
                    onClick = {
                        if (uiState.groups.isEmpty()) {
                            navController.navigate("group_create")
                        } else {
                            showQuickSplitPicker = true
                        }
                    },
                    containerColor = MaterialTheme.colorScheme.primary,
                    contentColor = MaterialTheme.colorScheme.onPrimary,
                ) {
                    Icon(Icons.Rounded.Add, contentDescription = "Quick Split")
                }
            }
        },
    ) { innerPadding ->
        NavHost(
            navController = navController,
            startDestination = BottomTab.GROUPS.route,
            modifier = Modifier
                .fillMaxSize()
                .padding(bottom = innerPadding.calculateBottomPadding()),
        ) {
            composable(BottomTab.GROUPS.route) {
                Box(modifier = Modifier.padding(top = innerPadding.calculateTopPadding())) {
                    HomeScreen(
                        user = session?.user,
                        groups = uiState.groups,
                        friends = uiState.friends,
                        isRefreshing = uiState.isRefreshing,
                        error = uiState.dataError,
                        onRefresh = { mainVm.loadBootstrap() },
                        onOpenGroup = { groupId -> navController.navigate("group/$groupId") },
                        onQuickSplit = {
                            if (uiState.groups.isEmpty()) {
                                navController.navigate("group_create")
                            } else {
                                showQuickSplitPicker = true
                            }
                        },
                        onCreateGroup = { navController.navigate("group_create") },
                        onAddFriend = {
                            showAddFriendSheet = true
                            navController.navigate(BottomTab.FRIENDS.route)
                        },
                        onOpenAccount = {
                            navController.navigate(BottomTab.ACCOUNT.route) {
                                popUpTo("groups") { saveState = true }
                                launchSingleTop = true
                                restoreState = true
                            }
                        },
                        onToggleStar = { g -> mainVm.toggleStarGroup(g.id, g.isStarred) },
                        onToggleArchive = { g -> mainVm.toggleArchiveGroup(g.id, g.isArchived) },
                    )
                }
            }

            composable(BottomTab.FRIENDS.route) {
                Box(modifier = Modifier.padding(top = innerPadding.calculateTopPadding())) {
                    FriendsScreen(
                        friends = uiState.friends,
                        isRefreshing = uiState.isRefreshing,
                        showAddSheet = showAddFriendSheet,
                        onDismissAddSheet = { showAddFriendSheet = false },
                        onOpenAddSheet = { showAddFriendSheet = true },
                        onRefresh = { mainVm.loadBootstrap() },
                        onAddFriend = { name, email -> mainVm.addFriend(name, email) },
                        onSendInvite = { friendId -> mainVm.sendFriendInvite(friendId) },
                        onRemoveFriend = { friendId -> mainVm.removeFriend(friendId) },
                        onOpenFriend = { friendId -> navController.navigate("friend/$friendId") },
                    )
                }
            }

            composable(
                route = "friend/{friendId}",
                arguments = listOf(navArgument("friendId") { type = NavType.StringType }),
            ) { entry ->
                val friendId = entry.arguments?.getString("friendId").orEmpty()
                FriendDetailScreen(
                    friendId = friendId,
                    apiClient = mainVm.apiClient,
                    onBack = {
                        mainVm.loadBootstrap()
                        navController.popBackStack()
                    },
                    onOpenGroup = { groupId -> navController.navigate("group/$groupId") },
                    onSendInvite = { fid -> mainVm.sendFriendInvite(fid) },
                    onToast = { mainVm.showToast(it) },
                )
            }

            composable(BottomTab.ACTIVITY.route) {
                Box(modifier = Modifier.padding(top = innerPadding.calculateTopPadding())) {
                    ActivityScreen(
                        activities = uiState.activities,
                        isRefreshing = uiState.isRefreshing,
                        onRefresh = { mainVm.loadBootstrap() },
                        onOpenGroup = { groupId -> navController.navigate("group/$groupId") },
                    )
                }
            }

            composable(BottomTab.ACCOUNT.route) {
                Box(modifier = Modifier.padding(top = innerPadding.calculateTopPadding())) {
                    AccountScreen(
                        user = session?.user,
                        themeMode = themeMode,
                        isProfileSaving = uiState.isProfileSaving,
                        isAvatarBusy = uiState.isAvatarBusy,
                        onThemeChange = { mainVm.setThemeMode(it) },
                        onSaveProfile = { name, upi, phone -> mainVm.updateProfile(name, upi, phone) },
                        onUploadAvatar = { bytes, mime, fileName -> mainVm.uploadAvatar(bytes, mime, fileName) },
                        onRemoveAvatar = { mainVm.removeAvatar() },
                        onShowMessage = { msg -> mainVm.showToast(msg) },
                        onSignOut = { mainVm.signOut() },
                    )
                }
            }

            composable("group_create") {
                CreateOrEditGroupScreen(
                    currentUser = session?.user,
                    friends = uiState.friends,
                    onBack = { navController.popBackStack() },
                    onSubmit = { name, type, symbol, code, simplify, participants ->
                        mainVm.createGroup(name, type, symbol, code, simplify, participants) { newId ->
                            navController.navigate("group/$newId") {
                                popUpTo("group_create") { inclusive = true }
                            }
                        }
                    },
                )
            }

            composable(
                route = "group/{groupId}",
                arguments = listOf(navArgument("groupId") { type = NavType.StringType }),
            ) { entry ->
                val groupId = entry.arguments?.getString("groupId").orEmpty()
                LaunchedEffect(groupId) {
                    groupVm.load(groupId)
                }
                GroupDetailScreen(
                    data = groupState.data,
                    isLoading = groupState.isLoading,
                    isRefreshing = groupState.isRefreshing,
                    isLoadingMoreExpenses = groupState.isLoadingMoreExpenses,
                    error = groupState.error,
                    savedUpiMap = savedUpiMap,
                    onBack = {
                        mainVm.loadBootstrap()
                        navController.popBackStack()
                    },
                    onRefresh = { groupVm.load(groupId, refresh = true) },
                    onLoadMoreExpenses = { groupVm.loadMoreExpenses(groupId) },
                    onAddExpense = {
                        editingExpense = null
                        expenseFormError = null
                        navController.navigate("group/$groupId/expense_form")
                    },
                    onOpenExpense = { expenseId ->
                        groupVm.loadExpenseDetail(groupId, expenseId)
                        showExpenseDetailSheet = true
                    },
                    onClaimParticipant = { pid ->
                        groupVm.claimParticipant(groupId, pid) { msg -> mainVm.showToast(msg) }
                    },
                    onToggleSimplifyDebts = { simplify ->
                        groupVm.toggleSimplifyDebts(groupId, simplify) { msg -> mainVm.showToast(msg) }
                    },
                    onInviteParticipant = { pid ->
                        groupVm.inviteParticipant(groupId, pid) { msg -> mainVm.showToast(msg) }
                    },
                    onEditGroup = { navController.navigate("group/$groupId/edit") },
                    onRecordSettlement = { fromId, toId, amountMinor, note ->
                        groupVm.recordSettlement(groupId, fromId, toId, amountMinor, note) { msg ->
                            mainVm.showToast(msg)
                            mainVm.loadBootstrap()
                        }
                    },
                    onSaveUpiId = { key, upi -> mainVm.saveUpiId(key, upi) },
                    onToast = { mainVm.showToast(it) },
                )

                if (showExpenseDetailSheet) {
                    val detailGroup = groupState.data?.group
                    ExpenseDetailBottomSheet(
                        expense = groupState.selectedExpense,
                        isLoading = groupState.isLoadingExpense,
                        currency = detailGroup?.currency ?: "₹",
                        currencyCode = detailGroup?.currencyCode,
                        participants = detailGroup?.participants ?: emptyList(),
                        currentUserId = session?.user?.id,
                        isGroupAdmin = groupState.data?.isAdmin == true,
                        myParticipantId = groupState.data?.myParticipantId,
                        onDismiss = {
                            showExpenseDetailSheet = false
                            groupVm.clearSelectedExpense()
                        },
                        onEdit = { exp ->
                            showExpenseDetailSheet = false
                            editingExpense = exp
                            expenseFormError = null
                            navController.navigate("group/$groupId/expense_form")
                        },
                        onDelete = { expenseId ->
                            groupVm.deleteExpense(groupId, expenseId) { msg ->
                                showExpenseDetailSheet = false
                                mainVm.showToast(msg)
                                mainVm.loadBootstrap()
                            }
                        },
                        onAddComment = { text ->
                            groupState.selectedExpense?.id?.let { eid ->
                                groupVm.addComment(groupId, eid, text) { err -> mainVm.showToast(err) }
                            }
                        },
                        onDeleteComment = { cid ->
                            groupState.selectedExpense?.id?.let { eid ->
                                groupVm.deleteComment(groupId, eid, cid) { err -> mainVm.showToast(err) }
                            }
                        },
                    )
                }
            }

            composable(
                route = "group/{groupId}/edit",
                arguments = listOf(navArgument("groupId") { type = NavType.StringType }),
            ) { entry ->
                val groupId = entry.arguments?.getString("groupId").orEmpty()
                val existing = groupState.data?.group
                CreateOrEditGroupScreen(
                    existingGroup = existing,
                    currentUser = session?.user,
                    friends = uiState.friends,
                    isSaving = groupState.isSaving,
                    onBack = { navController.popBackStack() },
                    onSubmit = { name, type, symbol, code, simplify, participants ->
                        groupVm.updateGroup(
                            groupId = groupId,
                            name = name,
                            groupType = type,
                            currency = symbol,
                            currencyCode = code,
                            simplifyDebts = simplify,
                            participants = participants,
                            onSuccess = {
                                mainVm.showToast("Group updated")
                                mainVm.loadBootstrap()
                                navController.popBackStack()
                            },
                            onError = { err -> mainVm.showToast(err) },
                        )
                    },
                )
            }

            composable(
                route = "group/{groupId}/expense_form",
                arguments = listOf(navArgument("groupId") { type = NavType.StringType }),
            ) { entry ->
                val groupId = entry.arguments?.getString("groupId").orEmpty()
                val detail = groupState.data
                val group = detail?.group
                if (group != null) {
                    ExpenseFormScreen(
                        groupCurrency = group.currency,
                        groupCurrencyCode = group.currencyCode,
                        participants = group.participants,
                        categories = detail.categories.ifEmpty { uiState.categories },
                        myParticipantId = detail.myParticipantId,
                        existingExpense = editingExpense,
                        isSaving = groupState.isSaving,
                        errorMessage = expenseFormError,
                        onBack = { navController.popBackStack() },
                        onSave = { payload ->
                            expenseFormError = null
                            groupVm.saveExpense(
                                groupId = groupId,
                                expenseId = editingExpense?.id,
                                payload = payload,
                                onSuccess = {
                                    editingExpense = null
                                    mainVm.showToast("Expense saved")
                                    mainVm.loadBootstrap()
                                    navController.popBackStack()
                                },
                                onError = { err -> expenseFormError = err },
                            )
                        },
                    )
                } else {
                    LoadingScreen("Loading group...")
                }
            }
        }
    }

    if (showQuickSplitPicker) {
        ModalBottomSheet(onDismissRequest = { showQuickSplitPicker = false }) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Text("Quick Split — Choose Group", style = MaterialTheme.typography.titleLarge)
                Text(
                    text = "Pick a group to jump straight into adding an expense.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    contentPadding = PaddingValues(vertical = 4.dp),
                ) {
                    items(uiState.groups.filter { !it.isArchived }, key = { it.id }) { g ->
                        SplityCard(
                            onClick = {
                                showQuickSplitPicker = false
                                editingExpense = null
                                expenseFormError = null
                                groupVm.load(g.id)
                                navController.navigate("group/${g.id}") {
                                    launchSingleTop = true
                                }
                                navController.navigate("group/${g.id}/expense_form")
                            },
                            contentPadding = PaddingValues(14.dp),
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                            ) {
                                Icon(
                                    imageVector = groupTypeIcon(g.groupType),
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.primary,
                                    modifier = Modifier.size(22.dp),
                                )
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(g.name, style = MaterialTheme.typography.titleMedium)
                                    Text(
                                        text = "${g.participantCount} members · ${g.currencyCode ?: g.currency}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                                Icon(Icons.Rounded.Add, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                            }
                        }
                    }
                }
            }
        }
    }
}
