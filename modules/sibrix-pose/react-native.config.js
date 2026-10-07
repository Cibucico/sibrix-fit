// Autolinking for the local module (mirrors react-native-vision-camera's setup).
module.exports = {
  dependency: {
    platforms: {
      android: {
        packageImportPath: 'import com.margelo.nitro.sibrixpose.SibrixPosePackage;',
        packageInstance: 'new SibrixPosePackage()',
      },
    },
  },
};
