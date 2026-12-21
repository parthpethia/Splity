package app.splity.android

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedContentTransitionScope
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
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
import androidx.compose.material3.FloatingActionButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Scaffold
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavBackStackEntry
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import app.splity.android.data.model.ExpenseDetailDto
import app.splity.android.ui.components.FloatingGlassBottomBar
import app.splity.android.ui.components.FloatingGlassNavigationRail
import app.splity.android.ui.components.FloatingGlassToastHost
import app.splity.android.ui.components.FloatingNavTab
import app.splity.android.ui.components.LoadingScreen
import app.splity.android.ui.components.SplityCard
import app.splity.android.ui.components.groupTypeIcon
import app.splity.android.ui.components.rememberAdaptiveMetrics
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

private val FloatingNavTabs = BottomTab.entries.map {
    FloatingNavTab(route = it.route, label = it.label, icon = it.icon)
}

private val PageEaseOut = CubicBezierEasing(0.22f, 1f, 0.36f, 1f)

private fun tabIndexOf(route: String?): Int? = when (route) {
    BottomTab.GROUPS.route -> 0
    BottomTab.FRIENDS.route -> 1
    BottomTab.ACTIVITY.route -> 2
    BottomTab.ACCOUNT.route -> 3
    else -> null
}

private fun isModalFormRoute(route: String?): Boolean =
    route == "group_create" || route?.endsWith("/expense_form") == true

private fun AnimatedContentTransitionScope<NavBackStackEntry>.pageEnterTransition(
    useVerticalTabs: Boolean,
): EnterTransition {
    val fromRoute = initialState.destination.route
    val toRoute = targetState.destination.route
    val fromTab = tabIndexOf(fromRoute)
    val toTab = tabIndexOf(toRoute)

    if (fromTab != null && toTab != null) {
        val dir = if (toTab >= fromTab) 1 else -1
        return if (useVerticalTabs) {
            slideInVertically(animationSpec = tween(320, easing = PageEaseOut)) { h ->
                dir * (h * 0.12f).toInt()
            } + fadeIn(animationSpec = tween(250, easing = FastOutSlowInEasing)) +
                scaleIn(initialScale = 0.975f, animationSpec = tween(320, easing = PageEaseOut))
        } else {
            slideInHorizontally(animationSpec = tween(330, easing = PageEaseOut)) { w ->
                dir * (w * 0.16f).toInt()
            } + fadeIn(animationSpec = tween(250, easing = FastOutSlowInEasing)) +
                scaleIn(initialScale = 0.975f, animationSpec = tween(330, easing = PageEaseOut))
        }
    }

    if (isModalFormRoute(toRoute)) {
        return slideInVertically(animationSpec = tween(350, easing = PageEaseOut)) { h ->
            (h * 0.14f).toInt()
        } + fadeIn(animationSpec = tween(260, easing = FastOutSlowInEasing)) +
            scaleIn(initialScale = 0.96f, animationSpec = tween(350, easing = PageEaseOut))
    }

    return slideInHorizontally(animationSpec = tween(340, easing = PageEaseOut)) { w ->
        (w * 0.24f).toInt()
    } + fadeIn(animationSpec = tween(260, easing = FastOutSlowInEasing)) +
        scaleIn(initialScale = 0.97f, animationSpec = tween(340, easing = PageEaseOut))
}

private fun AnimatedContentTransitionScope<NavBackStackEntry>.pageExitTransition(
    useVerticalTabs: Boolean,
): ExitTransition {
    val fromRoute = initialState.destination.route
    val toRoute = targetState.destination.route
    val fromTab = tabIndexOf(fromRoute)
    val toTab = tabIndexOf(toRoute)

    if (fromTab != null && toTab != null) {
        val dir = if (toTab >= fromTab) -1 else 1
        return if (useVerticalTabs) {
            slideOutVertically(animationSpec = tween(300, easing = PageEaseOut)) { h ->
                dir * (h * 0.10f).toInt()
            } + fadeOut(animationSpec = tween(200)) +
                scaleOut(targetScale = 0.975f, animationSpec = tween(300, easing = PageEaseOut))
        } else {
            slideOutHorizontally(animationSpec = tween(310, easing = PageEaseOut)) { w ->
                dir * (w * 0.12f).toInt()
            } + fadeOut(animationSpec = tween(200)) +
                scaleOut(targetScale = 0.975f, animationSpec = tween(310, easing = PageEaseOut))
        }
    }

    if (isModalFormRoute(toRoute)) {
        return scaleOut(targetScale = 0.96f, animationSpec = tween(300, easing = PageEaseOut)) +
            fadeOut(animationSpec = tween(220))
    }

    return slideOutHorizontally(animationSpec = tween(320, easing = PageEaseOut)) { w ->
        -(w * 0.10f).toInt()
    } + fadeOut(animationSpec = tween(210)) +
        scaleOut(targetScale = 0.965f, animationSpec = tween(320, easing = PageEaseOut))
}

private fun AnimatedContentTransitionScope<NavBackStackEntry>.pagePopEnterTransition(
    useVerticalTabs: Boolean,
): EnterTransition {
    val fromRoute = initialState.destination.route
    val toRoute = targetState.destination.route
    val fromTab = tabIndexOf(fromRoute)
    val toTab = tabIndexOf(toRoute)

    if (fromTab != null && toTab != null) {
        return pageEnterTransition(useVerticalTabs)
    }

    if (isModalFormRoute(fromRoute)) {
        return scaleIn(initialScale = 0.96f, animationSpec = tween(320, easing = PageEaseOut)) +
            fadeIn(animationSpec = tween(240, easing = FastOutSlowInEasing))
    }

    return slideInHorizontally(animationSpec = tween(320, easing = PageEaseOut)) { w ->
        -(w * 0.10f).toInt()
    } + fadeIn(animationSpec = tween(240, easing = FastOutSlowInEasing)) +
        scaleIn(initialScale = 0.965f, animationSpec = tween(320, easing = PageEaseOut))
}

private fun AnimatedContentTransitionScope<NavBackStackEntry>.pagePopExitTransition(
    useVerticalTabs: Boolean,
): ExitTransition {
    val fromRoute = initialState.destination.route
    val toRoute = targetState.destination.route
    val fromTab = tabIndexOf(fromRoute)
    val toTab = tabIndexOf(toRoute)

    if (fromTab != null && toTab != null) {
        return pageExitTransition(useVerticalTabs)
    }

    if (isModalFormRoute(fromRoute)) {
        return slideOutVertically(animationSpec = tween(290, easing = PageEaseOut)) { h ->
            (h * 0.14f).toInt()
        } + fadeOut(animationSpec = tween(200)) +
            scaleOut(targetScale = 0.96f, animationSpec = tween(290, easing = PageEaseOut))
    }

    return slideOutHorizontally(animationSpec = tween(310, easing = PageEaseOut)) { w ->
        (w * 0.24f).toInt()
    } + fadeOut(animationSpec = tween(210)) +
        scaleOut(targetScale = 0.97f, animationSpec = tween(310, easing = PageEaseOut))
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun SplityRoot(mainVm: MainViewModel) {
    val session by mainVm.session.collectAsState()
    val uiState by mainVm.uiState.collectAsState()
    val themeMode by mainVm.themeMode.collectAsState()
    val savedUpiMap by mainVm.savedUpiMap.collectAsState()
    val adaptive = rememberAdaptiveMetrics()

    if (uiState.isCheckingAuth) {
        LoadingScreen("Starting Splitsy...")
        return
    }

    if (session == null) {
        Box(modifier = Modifier.fillMaxSize()) {
            Scaffold(
                contentWindowInsets = WindowInsets.safeDrawing,
                containerColor = MaterialTheme.colorScheme.background,
            ) { padding ->
                AuthScreen(
                    outerPadding = padding,
                    isBusy = uiState.isAuthBusy,
                    error = uiState.authError,
                    infoMessage = uiState.authInfo,
                    onSignIn = { identifier, pwd -> mainVm.signIn(identifier, pwd) },
                    onSignUp = { name, email, phone, pwd -> mainVm.signUp(name, email, phone, pwd) },
                    onMagicLink = { identifier -> mainVm.sendMagicLink(identifier) },
                    onForgotPassword = { identifier -> mainVm.sendForgotPassword(identifier) },
                    onClearFeedback = { mainVm.clearAuthFeedback() },
                )
            }
            FloatingGlassToastHost(
                message = uiState.toastMessage,
                onDismiss = { mainVm.clearToast() },
                modifier = Modifier.align(Alignment.TopStart),
            )
        }
        return
    }

    if (uiState.isBootstrapping && uiState.groups.isEmpty()) {
        LoadingScreen("Syncing your groups...")
        return
    }

    val avatarByUserId = remember(session?.user, uiState.friends) {
        buildMap {
            session?.user?.let { u ->
                val url = u.avatarUrl?.trim()?.takeIf { it.isNotEmpty() }
                if (url != null) put(u.id, url)
            }
            uiState.friends.forEach { f ->
                val fid = f.friendUserId
                val url = f.avatarUrl?.trim()?.takeIf { it.isNotEmpty() }
                if (fid != null && url != null) put(fid, url)
            }
        }
    }

    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = backStackEntry?.destination?.route
    val showBottomBar = currentRoute in BottomTab.entries.map { it.route }
    val useRail = showBottomBar && adaptive.useNavigationRail

    var showAddFriendSheet by remember { mutableStateOf(false) }
    var showQuickSplitPicker by remember { mutableStateOf(false) }

    val groupVm: GroupDetailViewModel = viewModel(
        factory = GroupDetailViewModel.Factory(mainVm.apiClient),
    )
    val groupState by groupVm.uiState.collectAsState()
    var editingExpense by remember { mutableStateOf<ExpenseDetailDto?>(null) }
    var expenseFormError by remember { mutableStateOf<String?>(null) }
    var showExpenseDetailSheet by remember { mutableStateOf(false) }

    fun navigateToTab(route: String) {
        if (currentRoute != route) {
            navController.navigate(route) {
                popUpTo("groups") { saveState = true }
                launchSingleTop = true
                restoreState = true
            }
        }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        Row(
            modifier = Modifier
                .fillMaxSize()
                .background(MaterialTheme.colorScheme.background),
        ) {
            AnimatedVisibility(
                visible = useRail,
                enter = slideInHorizontally(animationSpec = tween(300, easing = PageEaseOut)) { -it } +
                    fadeIn(animationSpec = tween(240)),
                exit = slideOutHorizontally(animationSpec = tween(240, easing = PageEaseOut)) { -it } +
                    fadeOut(animationSpec = tween(180)),
            ) {
                FloatingGlassNavigationRail(
                    tabs = FloatingNavTabs,
                    currentRoute = currentRoute,
                    onSelectTab = { navigateToTab(it) },
                )
            }

            Scaffold(
                modifier = Modifier.weight(1f),
                containerColor = MaterialTheme.colorScheme.background,
                contentWindowInsets = if (useRail) {
                    WindowInsets.safeDrawing.only(WindowInsetsSides.Vertical + WindowInsetsSides.End)
                } else {
                    WindowInsets.safeDrawing
                },
                bottomBar = {
                AnimatedVisibility(
                    visible = showBottomBar && !useRail,
                    enter = slideInVertically(animationSpec = tween(320, easing = PageEaseOut)) { it } +
                        fadeIn(animationSpec = tween(240)),
                    exit = slideOutVertically(animationSpec = tween(330, easing = PageEaseOut)) { it } +
                        fadeOut(animationSpec = tween(260)),
                ) {
                    FloatingGlassBottomBar(
                        tabs = FloatingNavTabs,
                        currentRoute = currentRoute,
                        onSelectTab = { navigateToTab(it) },
                    )
                }
            },
            floatingActionButton = {
                AnimatedVisibility(
                    visible = currentRoute == BottomTab.GROUPS.route,
                    enter = scaleIn(
                        initialScale = 0.78f,
                        animationSpec = spring(dampingRatio = 0.68f, stiffness = 420f),
                    ) + fadeIn(animationSpec = tween(200)),
                    exit = scaleOut(
                        targetScale = 0.78f,
                        animationSpec = tween(180),
                    ) + fadeOut(animationSpec = tween(160)),
                ) {
                    FloatingActionButton(
                        onClick = {
                            if (uiState.groups.isEmpty()) {
                                navController.navigate("group_create")
                            } else {
                                showQuickSplitPicker = true
                            }
                        },
                        shape = RoundedCornerShape(18.dp),
                        elevation = FloatingActionButtonDefaults.elevation(
                            defaultElevation = 6.dp,
                            pressedElevation = 10.dp,
                        ),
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
                modifier = Modifier.fillMaxSize(),
                enterTransition = { pageEnterTransition(adaptive.useNavigationRail) },
                exitTransition = { pageExitTransition(adaptive.useNavigationRail) },
                popEnterTransition = { pagePopEnterTransition(adaptive.useNavigationRail) },
                popExitTransition = { pagePopExitTransition(adaptive.useNavigationRail) },
            ) {
                composable(BottomTab.GROUPS.route) {
                    HomeScreen(
                        outerPadding = innerPadding,
                        user = session?.user,
                        groups = uiState.groups,
                        friends = uiState.friends,
                        busyGroupIds = uiState.busyGroupIds,
                        isRefreshing = uiState.isRefreshing,
                        error = uiState.dataError,
                        onRefresh = { mainVm.loadBootstrap() },
                        onOpenGroup = { groupId ->
                            navController.navigate("group/$groupId") { launchSingleTop = true }
                        },
                        onQuickSplit = {
                            if (uiState.groups.isEmpty()) {
                                navController.navigate("group_create") { launchSingleTop = true }
                            } else {
                                showQuickSplitPicker = true
                            }
                        },
                        onCreateGroup = {
                            navController.navigate("group_create") { launchSingleTop = true }
                        },
                        onAddFriend = {
                            showAddFriendSheet = true
                            navigateToTab(BottomTab.FRIENDS.route)
                        },
                        onOpenAccount = { navigateToTab(BottomTab.ACCOUNT.route) },
                        onToggleStar = { g -> mainVm.toggleStarGroup(g.id, g.isStarred) },
                        onToggleArchive = { g -> mainVm.toggleArchiveGroup(g.id, g.isArchived) },
                    )
                }

                composable(BottomTab.FRIENDS.route) {
                    FriendsScreen(
                        outerPadding = innerPadding,
                        friends = uiState.friends,
                        deviceContacts = uiState.deviceContacts,
                        matchedContacts = uiState.matchedContacts,
                        isSyncingContacts = uiState.isSyncingContacts,
                        contactsSyncedOnce = uiState.contactsSyncedOnce,
                        contactsError = uiState.contactsError,
                        busyContactIds = uiState.busyContactIds,
                        isRefreshing = uiState.isRefreshing,
                        isAddingFriend = uiState.isAddingFriend,
                        busyFriendIds = uiState.busyFriendIds,
                        showAddSheet = showAddFriendSheet,
                        onDismissAddSheet = { showAddFriendSheet = false },
                        onOpenAddSheet = { showAddFriendSheet = true },
                        onRefresh = { mainVm.loadBootstrap() },
                        onSyncContacts = { ctx, force -> mainVm.syncDeviceContacts(ctx, force) },
                        onAddFriend = { name, email, onDone -> mainVm.addFriend(name, email, onDone) },
                        onAddFromContact = { contactId, name, email, friendUserId, onDone ->
                            mainVm.addFriendFromContact(contactId, name, email, friendUserId, onDone)
                        },
                        onSendInvite = { friendId -> mainVm.sendFriendInvite(friendId) },
                        onRemoveFriend = { friendId -> mainVm.removeFriend(friendId) },
                        onOpenFriend = { friendId ->
                            navController.navigate("friend/$friendId") { launchSingleTop = true }
                        },
                    )
                }

                composable(
                    route = "friend/{friendId}",
                    arguments = listOf(navArgument("friendId") { type = NavType.StringType }),
                ) { entry ->
                    val friendId = entry.arguments?.getString("friendId").orEmpty()
                    val previewFriend = remember(friendId, uiState.friends) {
                        uiState.friends.firstOrNull { it.id == friendId }
                    }
                    FriendDetailScreen(
                        friendId = friendId,
                        previewFriend = previewFriend,
                        isSendingInvite = friendId in uiState.busyFriendIds,
                        apiClient = mainVm.apiClient,
                        onBack = {
                            mainVm.loadBootstrap()
                            navController.popBackStack()
                        },
                        onOpenGroup = { groupId ->
                            navController.navigate("group/$groupId") { launchSingleTop = true }
                        },
                        onSendInvite = { fid -> mainVm.sendFriendInvite(fid) },
                        onToast = { mainVm.showToast(it) },
                    )
                }

                composable(BottomTab.ACTIVITY.route) {
                    ActivityScreen(
                        outerPadding = innerPadding,
                        activities = uiState.activities,
                        isRefreshing = uiState.isRefreshing,
                        onRefresh = { mainVm.loadBootstrap() },
                        onOpenGroup = { groupId ->
                            navController.navigate("group/$groupId") { launchSingleTop = true }
                        },
                    )
                }

                composable(BottomTab.ACCOUNT.route) {
                    AccountScreen(
                        outerPadding = innerPadding,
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

                composable("group_create") {
                    CreateOrEditGroupScreen(
                        currentUser = session?.user,
                        friends = uiState.friends,
                        avatarByUserId = avatarByUserId,
                        isSaving = uiState.isCreatingGroup,
                        onBack = { navController.popBackStack() },
                        onSubmit = { name, type, symbol, code, simplify, participants ->
                            mainVm.createGroup(name, type, symbol, code, simplify, participants) { newId ->
                                navController.navigate("group/$newId") {
                                    popUpTo("group_create") { inclusive = true }
                                    launchSingleTop = true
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
                    val previewGroup = remember(groupId, uiState.groups) {
                        uiState.groups.firstOrNull { it.id == groupId }
                    }
                    LaunchedEffect(groupId) {
                        groupVm.load(groupId)
                    }
                    GroupDetailScreen(
                        data = groupState.data,
                        previewGroup = previewGroup,
                        avatarByUserId = avatarByUserId,
                        isLoading = groupState.isLoading,
                        isRefreshing = groupState.isRefreshing,
                        isSaving = groupState.isSaving,
                        invitingParticipantIds = groupState.invitingParticipantIds,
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
                            navController.navigate("group/$groupId/expense_form") {
                                launchSingleTop = true
                            }
                        },
                        onOpenExpense = { expenseId ->
                            groupVm.loadExpenseDetail(groupId, expenseId)
                            showExpenseDetailSheet = true
                        },
                        onToggleSimplifyDebts = { simplify ->
                            groupVm.toggleSimplifyDebts(groupId, simplify) { msg -> mainVm.showToast(msg) }
                        },
                        onInviteParticipant = { pid ->
                            groupVm.inviteParticipant(groupId, pid) { msg -> mainVm.showToast(msg) }
                        },
                        onEditGroup = {
                            navController.navigate("group/$groupId/edit") { launchSingleTop = true }
                        },
                        onDeleteGroup = {
                            groupVm.deleteGroup(
                                groupId = groupId,
                                onDeleted = {
                                    mainVm.onGroupDeleted(groupId)
                                    mainVm.showToast("Group deleted")
                                    navController.popBackStack(BottomTab.GROUPS.route, inclusive = false)
                                },
                                onError = { err -> mainVm.showToast(err) },
                            )
                        },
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
                            isBusy = groupState.isSaving,
                            isSubmittingComment = groupState.isSubmittingComment,
                            currency = detailGroup?.currency ?: "₹",
                            currencyCode = detailGroup?.currencyCode,
                            participants = detailGroup?.participants ?: emptyList(),
                            participantProfiles = groupState.data?.participantProfiles ?: emptyMap(),
                            avatarByUserId = avatarByUserId,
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
                                navController.navigate("group/$groupId/expense_form") {
                                    launchSingleTop = true
                                }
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
                    val canDelete = groupState.data?.isAdmin == true
                    CreateOrEditGroupScreen(
                        existingGroup = existing,
                        currentUser = session?.user,
                        friends = uiState.friends,
                        avatarByUserId = avatarByUserId,
                        isSaving = groupState.isSaving,
                        onBack = { navController.popBackStack() },
                        onDeleteGroup = if (canDelete) {
                            {
                                groupVm.deleteGroup(
                                    groupId = groupId,
                                    onDeleted = {
                                        mainVm.onGroupDeleted(groupId)
                                        mainVm.showToast("Group deleted")
                                        navController.popBackStack(BottomTab.GROUPS.route, inclusive = false)
                                    },
                                    onError = { err -> mainVm.showToast(err) },
                                )
                            }
                        } else {
                            null
                        },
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
                            participantProfiles = detail.participantProfiles,
                            avatarByUserId = avatarByUserId,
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
    }

        FloatingGlassToastHost(
            message = uiState.toastMessage,
            onDismiss = { mainVm.clearToast() },
            modifier = Modifier.align(Alignment.TopStart),
        )
    }

    if (showQuickSplitPicker) {
        ModalBottomSheet(onDismissRequest = { showQuickSplitPicker = false }) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 20.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Text("Quick Split — Choose Group", style = MaterialTheme.typography.titleLarge)
                Text(
                    text = "Pick a group to jump straight into adding an expense.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                LazyColumn(
                    modifier = Modifier.heightIn(max = 420.dp),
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
                                navController.navigate("group/${g.id}/expense_form") {
                                    launchSingleTop = true
                                }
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
                                    Text(
                                        text = g.name,
                                        style = MaterialTheme.typography.titleMedium,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Text(
                                        text = "${g.participantCount} members · ${g.currencyCode ?: g.currency}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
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
